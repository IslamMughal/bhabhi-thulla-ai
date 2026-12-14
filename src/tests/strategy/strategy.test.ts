import { describe, expect, it } from "vitest";
import { CardId, DEFAULT_RULE_CONFIG, GamePlayerSetup } from "@/types/game";
import {
  createStartedGame,
  dispatchGameAction,
} from "@/features/game/game-engine";
import { generateMoveRecommendation } from "@/features/strategy/recommend-move";

describe("Strategy engine — suit exhaustion & ducking advice", () => {
  it("Warns about Thulla risk when a later opponent is inferred void in lead suit and suggests ducking", () => {
    const participants: GamePlayerSetup[] = [
      { id: "p1", friendId: null, isUser: true, displayName: "You", avatar: "Y", seatIndex: 0, initialCardCount: 11, hasAceOfSpades: true },
      { id: "p2", friendId: "f2", isUser: false, displayName: "Ali", avatar: "A", seatIndex: 1, initialCardCount: 11, hasAceOfSpades: false },
      { id: "p3", friendId: "f3", isUser: false, displayName: "Bilal", avatar: "B", seatIndex: 2, initialCardCount: 10, hasAceOfSpades: false },
      { id: "p4", friendId: "f4", isUser: false, displayName: "Zain", avatar: "Z", seatIndex: 3, initialCardCount: 10, hasAceOfSpades: false },
      { id: "p5", friendId: "f5", isUser: false, displayName: "Omar", avatar: "O", seatIndex: 4, initialCardCount: 10, hasAceOfSpades: false },
    ];

    const hand: CardId[] = [
      "AS","KS","QS","AH","3H","QH","AD","KD","AC","KC","2C",
    ];

    let game = createStartedGame({
      gameId: "strat-1",
      participants,
      initialHandsByPlayer: { p1: hand },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });

    // Round 1 completes
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p1", cardId: "AS" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p2", cardId: "10S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p3", cardId: "9S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p4", cardId: "8S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p5", cardId: "7S" });

    // Round 2: p1 leads Hearts -> p3 (Bilal) is void in Hearts and Thullas with 2D onto p2's JH
    game = dispatchGameAction(game, { type: "ROUND_STARTED", roundNumber: 2, starterId: "p1", isFirstRound: false });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p1", cardId: "3H" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p2", cardId: "JH" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p3", cardId: "2D" });
    game = dispatchGameAction(game, {
      type: "THULLA_CONFIRMED",
      roundNumber: 2,
      thullaPlayerId: "p3",
      recipientId: "p2",
      thullaCardId: "2D",
      tableCardIds: game.currentRound!.pendingThulla!.pileCardIds,
    });

    // Bilal (p3) is now inferred void in Hearts!
    expect(game.inferredSuitVoid["p3"]?.hearts).toBe(true);

    // Round 3: p2 leads KH, p1 has AH and QH -> p1 should prefer ducking with QH under KH because p3 (after p1) is void in Hearts!
    game = dispatchGameAction(game, { type: "ROUND_STARTED", roundNumber: 3, starterId: "p2", isFirstRound: false });
    // Wait: turn order from p2 is p2 -> p3 -> p4 -> p5 -> p1, so p1 is last!
    // Let's instead have p5 start Round 3 with KH -> turn order p5 -> p1 -> p2 -> p3 -> p4 (so p3 acts AFTER p1!)
    // Let's undo R3 start and start with p5 for this scenario
    game = dispatchGameAction(
      { ...game, events: game.events.slice(0, -1), currentRound: null, phase: "PRE_ROUND" },
      { type: "ROUND_STARTED", roundNumber: 3, starterId: "p5", isFirstRound: false }
    );
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 3, playerId: "p5", cardId: "KH" });

    const rec = generateMoveRecommendation(game, "p1");
    expect(rec).not.toBeNull();
    expect(rec!.suggestedCardId).toBe("QH");
    expect(rec!.knownFacts.some((f) => f.includes("Bilal"))).toBe(true);
  });
});
