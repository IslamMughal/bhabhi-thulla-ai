import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CardId, DEFAULT_RULE_CONFIG, GamePlayerSetup } from "@/types/game";
import {
  createStartedGame,
  dispatchGameAction,
} from "@/features/game/game-engine";
import {
  getGameById,
  getLatestActiveGame,
  saveGameState,
} from "@/lib/db/bhabhi-db";

describe("AT-15: Offline persistence and state restoration", () => {
  it("Restores the last confirmed game state after reopening", async () => {
    const participants: GamePlayerSetup[] = [
      { id: "p1", friendId: null, isUser: true, displayName: "You", avatar: "Y", seatIndex: 0, initialCardCount: 11, hasAceOfSpades: true },
      { id: "p2", friendId: "f2", isUser: false, displayName: "Ali", avatar: "A", seatIndex: 1, initialCardCount: 11, hasAceOfSpades: false },
      { id: "p3", friendId: "f3", isUser: false, displayName: "Bilal", avatar: "B", seatIndex: 2, initialCardCount: 10, hasAceOfSpades: false },
      { id: "p4", friendId: "f4", isUser: false, displayName: "Zain", avatar: "Z", seatIndex: 3, initialCardCount: 10, hasAceOfSpades: false },
      { id: "p5", friendId: "f5", isUser: false, displayName: "Omar", avatar: "O", seatIndex: 4, initialCardCount: 10, hasAceOfSpades: false },
    ];

    const hand: CardId[] = [
      "AS","KS","QS","AH","KH","QH","AD","KD","AC","KC","2C",
    ];

    let game = createStartedGame({
      gameId: "persist-test-1",
      participants,
      initialHandsByPlayer: { p1: hand },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });

    game = dispatchGameAction(game, {
      type: "CARD_PLAYED",
      roundNumber: 1,
      playerId: "p1",
      cardId: "AS",
    });

    await saveGameState(game);

    const restored = await getGameById("persist-test-1");
    expect(restored).toBeDefined();
    expect(restored!.id).toBe("persist-test-1");
    expect(restored!.currentTurnPlayerId).toBe("p2");
    expect(restored!.players[0].currentCardCount).toBe(10);
    expect(restored!.cardLocations["AS"].location).toBe("ROUND_TABLE");

    const latestActive = await getLatestActiveGame();
    expect(latestActive?.id).toBe("persist-test-1");
  });
});
