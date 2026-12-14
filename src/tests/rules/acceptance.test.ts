import { describe, expect, it } from "vitest";
import {
  CardId,
  DEFAULT_RULE_CONFIG,
  FriendProfile,
  GamePlayerSetup,
} from "@/types/game";
import {
  correctMoveInGame,
  createStartedGame,
  dispatchGameAction,
  undoLastGameAction,
  validateGameSetup,
} from "@/features/game/game-engine";
import {
  getPlayerKnownCards,
  validateLedgerInvariants,
} from "@/features/game/card-ledger";
import { buildFriendProfilesFromGames } from "@/features/strategy/opponent-profile";
import { generateMoveRecommendation } from "@/features/strategy/recommend-move";

function make5Players(
  counts: [number, number, number, number, number],
  aceOwnerIndex = 0
): GamePlayerSetup[] {
  const names = ["You", "Ali", "Bilal", "Zain", "Omar"];
  return names.map((name, i) => ({
    id: `p${i + 1}`,
    friendId: i === 0 ? null : `f${i + 1}`,
    isUser: i === 0,
    displayName: name,
    avatar: name[0],
    seatIndex: i,
    initialCardCount: counts[i],
    hasAceOfSpades: i === aceOwnerIndex,
  }));
}

const USER_11_HAND_WITH_AS: CardId[] = [
  "AS",
  "KS",
  "QS",
  "AH",
  "KH",
  "QH",
  "AD",
  "KD",
  "AC",
  "KC",
  "2C",
];

const USER_11_HAND_NO_AS: CardId[] = [
  "KS",
  "QS",
  "JS",
  "AH",
  "KH",
  "QH",
  "AD",
  "KD",
  "AC",
  "KC",
  "2C",
];

describe("Bhabhi Thulla AI – Acceptance Tests (AT-01 through AT-17)", () => {
  it("AT-01: Accepts 5-player game with card counts 11, 11, 10, 10, 10 totaling 52", () => {
    const participants = make5Players([11, 11, 10, 10, 10], 0);
    const validation = validateGameSetup({
      participants,
      initialHandsByPlayer: { p1: USER_11_HAND_WITH_AS },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });
    expect(validation.valid).toBe(true);
    expect(validation.totalCards).toBe(52);
    expect(validation.discrepancy).toBe(0);
  });

  it("AT-02: Blocks start when card distribution totals 51 or 53 and shows exact discrepancy", () => {
    const p51 = make5Players([11, 10, 10, 10, 10], 0);
    const res51 = validateGameSetup({
      participants: p51,
      initialHandsByPlayer: { p1: USER_11_HAND_WITH_AS },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });
    expect(res51.valid).toBe(false);
    expect(res51.totalCards).toBe(51);
    expect(res51.discrepancy).toBe(-1);
    expect(res51.errors.some((e) => e.includes("1 short"))).toBe(true);

    const p53 = make5Players([11, 12, 10, 10, 10], 0);
    const res53 = validateGameSetup({
      participants: p53,
      initialHandsByPlayer: { p1: USER_11_HAND_WITH_AS },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });
    expect(res53.valid).toBe(false);
    expect(res53.totalCards).toBe(53);
    expect(res53.discrepancy).toBe(1);
    expect(res53.errors.some((e) => e.includes("+1 too many"))).toBe(true);
  });

  it("AT-03: Blocks duplicate card assignment across two players' initial hands", () => {
    const participants = make5Players([11, 11, 10, 10, 10], 0);
    const validation = validateGameSetup({
      participants,
      initialHandsByPlayer: {
        p1: USER_11_HAND_WITH_AS,
        p2: ["KS"], // KS already in p1's hand!
      },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });
    expect(validation.valid).toBe(false);
    expect(validation.errors.some((e) => e.includes("Duplicate card KS"))).toBe(
      true
    );
  });

  it("AT-04: Ace of Spades assigned to Player C (p3) selects Player C as first-round starter", () => {
    const participants = make5Players([11, 11, 10, 10, 10], 2);
    const game = createStartedGame({
      gameId: "g-at04",
      participants,
      initialHandsByPlayer: {
        p1: USER_11_HAND_NO_AS,
        p3: ["AS"],
      },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });

    expect(game.currentRound?.roundNumber).toBe(1);
    expect(game.currentRound?.starterPlayerId).toBe("p3");
    expect(game.currentTurnPlayerId).toBe("p3");
    expect(getPlayerKnownCards(game, "p3")).toContain("AS");
    expect(validateLedgerInvariants(game).valid).toBe(true);
  });

  it("AT-05: First round grace rule — player without Spades plays a Diamond; no Thulla is awarded and all cards go to waste", () => {
    const participants = make5Players([11, 11, 10, 10, 10], 0);
    let game = createStartedGame({
      gameId: "g-at05",
      participants,
      initialHandsByPlayer: { p1: USER_11_HAND_WITH_AS },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });

    game = dispatchGameAction(game, {
      type: "CARD_PLAYED",
      roundNumber: 1,
      playerId: "p1",
      cardId: "AS",
    });
    game = dispatchGameAction(game, {
      type: "CARD_PLAYED",
      roundNumber: 1,
      playerId: "p2",
      cardId: "10S",
    });
    // p3 has no Spades and plays a Diamond!
    game = dispatchGameAction(game, {
      type: "CARD_PLAYED",
      roundNumber: 1,
      playerId: "p3",
      cardId: "7D",
    });
    expect(game.phase).toBe("PLAYING_ROUND"); // No Thulla stop!

    game = dispatchGameAction(game, {
      type: "CARD_PLAYED",
      roundNumber: 1,
      playerId: "p4",
      cardId: "9S",
    });
    game = dispatchGameAction(game, {
      type: "CARD_PLAYED",
      roundNumber: 1,
      playerId: "p5",
      cardId: "2S",
    });

    expect(game.phase).toBe("PRE_ROUND");
    expect(game.wastePile).toHaveLength(5);
    expect(game.wastePile).toContain("7D");
    expect(game.nextRoundStarterId).toBe("p1"); // AS won Spades
    expect(validateLedgerInvariants(game).valid).toBe(true);
  });

  it("AT-06: Normal round — player with known hand holding required suit must follow suit", () => {
    const participants = make5Players([11, 11, 10, 10, 10], 1);
    let game = createStartedGame({
      gameId: "g-at06",
      participants,
      initialHandsByPlayer: {
        p1: USER_11_HAND_NO_AS,
        p2: ["AS"],
      },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });

    // Complete Round 1 (p2 leads AS, p3..p5, p1 plays KS)
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p2", cardId: "AS" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p3", cardId: "10S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p4", cardId: "9S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p5", cardId: "8S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p1", cardId: "KS" });

    // Round 2: p2 leads Hearts (10H), p3 plays 9H, p4 plays 8H, p5 plays 7H, then p1 has AH/KH/QH
    game = dispatchGameAction(game, {
      type: "ROUND_STARTED",
      roundNumber: 2,
      starterId: "p2",
      isFirstRound: false,
    });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p2", cardId: "10H" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p3", cardId: "9H" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p4", cardId: "8H" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p5", cardId: "7H" });

    // p1 tries to play 2C (off-suit) despite holding AH, KH, QH
    expect(() =>
      dispatchGameAction(game, {
        type: "CARD_PLAYED",
        roundNumber: 2,
        playerId: "p1",
        cardId: "2C",
      })
    ).toThrow(/must follow suit/i);
  });

  it("AT-07 & AT-08: Normal round Thulla stops immediately and transfers all played table cards to highest required-suit player", () => {
    const participants = make5Players([11, 11, 10, 10, 10], 0);
    let game = createStartedGame({
      gameId: "g-at07",
      participants,
      initialHandsByPlayer: { p1: USER_11_HAND_WITH_AS },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });

    // Finish Round 1
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p1", cardId: "AS" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p2", cardId: "10S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p3", cardId: "9S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p4", cardId: "8S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p5", cardId: "7S" });

    // Round 2: p1 leads 2C, p2 plays QC (currently highest!), p3 plays 3H -> Thulla!
    // p4 and p5 must NOT play.
    game = dispatchGameAction(game, {
      type: "ROUND_STARTED",
      roundNumber: 2,
      starterId: "p1",
      isFirstRound: false,
    });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p1", cardId: "2C" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p2", cardId: "QC" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p3", cardId: "3H" });

    expect(game.phase).toBe("THULLA_CONFIRMATION");
    expect(game.currentTurnPlayerId).toBeNull();
    expect(game.currentRound?.pendingThulla?.suggestedRecipientId).toBe("p2");
    expect(game.currentRound?.pendingThulla?.pileCardIds).toHaveLength(3);

    const p2CountBefore = game.players.find((p) => p.id === "p2")!.currentCardCount;
    expect(p2CountBefore).toBe(9); // started 11, played R1 (10), played R2 (9)

    game = dispatchGameAction(game, {
      type: "THULLA_CONFIRMED",
      roundNumber: 2,
      thullaPlayerId: "p3",
      recipientId: "p2",
      thullaCardId: "3H",
      tableCardIds: game.currentRound!.pendingThulla!.pileCardIds,
    });

    expect(game.phase).toBe("PRE_ROUND");
    expect(game.players.find((p) => p.id === "p2")!.currentCardCount).toBe(12);
    expect(getPlayerKnownCards(game, "p2")).toEqual(
      expect.arrayContaining(["2C", "QC", "3H"])
    );
    expect(game.nextRoundStarterId).toBe("p2");
    expect(game.inferredSuitVoid["p3"]?.clubs).toBe(true);
    expect(validateLedgerInvariants(game).valid).toBe(true);
  });

  it("AT-09: No Thulla in normal round moves table cards to waste and highest required-suit player starts next", () => {
    const participants = make5Players([11, 11, 10, 10, 10], 0);
    let game = createStartedGame({
      gameId: "g-at09",
      participants,
      initialHandsByPlayer: { p1: USER_11_HAND_WITH_AS },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });

    // R1
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p1", cardId: "AS" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p2", cardId: "10S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p3", cardId: "9S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p4", cardId: "8S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p5", cardId: "7S" });

    // R2: p1 leads 2C, p4 plays AC (highest!)
    game = dispatchGameAction(game, { type: "ROUND_STARTED", roundNumber: 2, starterId: "p1", isFirstRound: false });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p1", cardId: "2C" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p2", cardId: "3C" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p3", cardId: "4C" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p4", cardId: "JC" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p5", cardId: "5C" });

    expect(game.phase).toBe("PRE_ROUND");
    expect(game.wastePile).toHaveLength(10);
    expect(game.nextRoundStarterId).toBe("p4");
    expect(validateLedgerInvariants(game).valid).toBe(true);
  });

  it("AT-10 & AT-11: Player plays last card and receives Thulla -> stays active; player empties hand without Thulla -> becomes SAFE and is skipped", () => {
    // Use a 3-player distribution totaling 52: 20, 31, 1 (p3 has 1 card, p1 has 20, p2 has 31)
    // Wait: let's test both AT-10 and AT-11 cleanly in a 3-player game where p2 & p3 have 1 card each at start (e.g. 50, 1, 1? Wait, p1 user hand must be 50 cards!)
    // Actually 3-player: p1=25, p2=25, p3=2 (total 52) — or better: p1=26, p2=25, p3=1, or 4-player: p1=49? No, let's test with 4 players: p1=2, p2=2, p3=24, p4=24? Wait: user enters p1's initial hand of 2 cards!
    // Even simpler: 4 players with counts [2, 2, 24, 24] = 52!
    const participants: GamePlayerSetup[] = [
      { id: "p1", friendId: null, isUser: true, displayName: "You", avatar: "Y", seatIndex: 0, initialCardCount: 2, hasAceOfSpades: true },
      { id: "p2", friendId: "f2", isUser: false, displayName: "Ali", avatar: "A", seatIndex: 1, initialCardCount: 2, hasAceOfSpades: false },
      { id: "p3", friendId: "f3", isUser: false, displayName: "Bilal", avatar: "B", seatIndex: 2, initialCardCount: 24, hasAceOfSpades: false },
      { id: "p4", friendId: "f4", isUser: false, displayName: "Zain", avatar: "Z", seatIndex: 3, initialCardCount: 24, hasAceOfSpades: false },
    ];

    let game = createStartedGame({
      gameId: "g-at10-11",
      participants,
      initialHandsByPlayer: {
        p1: ["AS", "AH"],
        p2: ["2S", "KH"],
      },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });

    // R1: p1 plays AS (1 left), p2 plays 2S (1 left), p3 plays 3S, p4 plays 4S -> waste
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p1", cardId: "AS" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p2", cardId: "2S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p3", cardId: "3S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p4", cardId: "4S" });

    // R2: p1 plays last card AH! p2 plays last card KH (higher than AH!). p3 plays 2D -> Thulla!
    // p1 empties hand and does NOT receive Thulla -> p1 becomes SAFE! (AT-11)
    // p2 empties hand and DOES receive Thulla -> p2 takes pile (3 cards) and remains ACTIVE! (AT-10)
    game = dispatchGameAction(game, { type: "ROUND_STARTED", roundNumber: 2, starterId: "p1", isFirstRound: false });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p1", cardId: "AH" });
    expect(game.players.find((p) => p.id === "p1")!.status).toBe("ACTIVE"); // Not safe until round resolves!

    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p2", cardId: "KH" });
    // Wait: AH > KH, so AH is highest! Let's check: p1 played AH (Ace), p2 played KH (King). So p1 gets Thulla!
    // Let's verify AT-10 on p1 (p1 played last card AH, receives Thulla, stays ACTIVE!)
    // And p2 played last card KH, does NOT receive Thulla -> p2 becomes SAFE!
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p3", cardId: "2D" });
    expect(game.currentRound?.pendingThulla?.suggestedRecipientId).toBe("p1");

    game = dispatchGameAction(game, {
      type: "THULLA_CONFIRMED",
      roundNumber: 2,
      thullaPlayerId: "p3",
      recipientId: "p1",
      thullaCardId: "2D",
      tableCardIds: game.currentRound!.pendingThulla!.pileCardIds,
    });

    const p1 = game.players.find((p) => p.id === "p1")!;
    const p2 = game.players.find((p) => p.id === "p2")!;
    expect(p1.status).toBe("ACTIVE");
    expect(p1.currentCardCount).toBe(3); // AH, KH, 2D
    expect(p2.status).toBe("SAFE");
    expect(p2.currentCardCount).toBe(0);
    expect(game.nextRoundStarterId).toBe("p1");

    // R3: p1 leads, turn order must skip SAFE p2 and go directly to p3!
    game = dispatchGameAction(game, { type: "ROUND_STARTED", roundNumber: 3, starterId: "p1", isFirstRound: false });
    expect(game.currentRound?.expectedPlayerIds).toEqual(["p1", "p3", "p4"]);
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 3, playerId: "p1", cardId: "2D" });
    expect(game.currentTurnPlayerId).toBe("p3");
    expect(validateLedgerInvariants(game).valid).toBe(true);
  });

  it("AT-12 & AT-13: Voluntary hand transfer accepted moves all giver cards and marks giver SAFE; rejected changes nothing", () => {
    const participants = make5Players([11, 11, 10, 10, 10], 0);
    let game = createStartedGame({
      gameId: "g-at12",
      participants,
      initialHandsByPlayer: { p1: USER_11_HAND_WITH_AS },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });

    // Play Round 1 so we enter PRE_ROUND
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p1", cardId: "AS" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p2", cardId: "10S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p3", cardId: "9S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p4", cardId: "8S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p5", cardId: "7S" });

    // AT-13: p1 requests p4, p4 rejects -> no ownership or count changes
    game = dispatchGameAction(game, {
      type: "TRANSFER_REJECTED",
      requesterId: "p1",
      giverId: "p4",
    });
    expect(game.players.find((p) => p.id === "p1")!.currentCardCount).toBe(10);
    expect(game.players.find((p) => p.id === "p4")!.currentCardCount).toBe(9);
    expect(game.players.find((p) => p.id === "p4")!.status).toBe("ACTIVE");

    // AT-12: p1 requests p4, p4 accepts -> p4's 9 cards move to p1, p4 becomes SAFE
    game = dispatchGameAction(game, {
      type: "TRANSFER_ACCEPTED",
      requesterId: "p1",
      giverId: "p4",
    });
    expect(game.players.find((p) => p.id === "p1")!.currentCardCount).toBe(19);
    expect(game.players.find((p) => p.id === "p4")!.currentCardCount).toBe(0);
    expect(game.players.find((p) => p.id === "p4")!.status).toBe("SAFE");
    expect(validateLedgerInvariants(game).valid).toBe(true);
  });

  it("AT-14: Friend statistics remain attached to friendId across games when seating changes", () => {
    const friends: FriendProfile[] = [
      { id: "f-ali", name: "Ali", avatar: "A", notes: "", createdAt: "2026-01-01", updatedAt: "2026-01-01" },
    ];

    const g1 = createStartedGame({
      gameId: "g1",
      participants: [
        { id: "p1", friendId: null, isUser: true, displayName: "You", avatar: "Y", seatIndex: 0, initialCardCount: 26, hasAceOfSpades: true },
        { id: "p2", friendId: "f-ali", isUser: false, displayName: "Ali", avatar: "A", seatIndex: 1, initialCardCount: 26, hasAceOfSpades: false },
      ],
      initialHandsByPlayer: {
        p1: [
          "AS","KS","QS","JS","10S","9S","8S","7S","6S","5S","4S","3S","2S",
          "AH","KH","QH","JH","10H","9H","8H","7H","6H","5H","4H","3H","2H",
        ],
      },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });

    // Game 2: Ali moves to seatIndex 0!
    const g2 = createStartedGame({
      gameId: "g2",
      participants: [
        { id: "p2", friendId: "f-ali", isUser: false, displayName: "Ali", avatar: "A", seatIndex: 0, initialCardCount: 26, hasAceOfSpades: false },
        { id: "p1", friendId: null, isUser: true, displayName: "You", avatar: "Y", seatIndex: 1, initialCardCount: 26, hasAceOfSpades: true },
      ],
      initialHandsByPlayer: {
        p1: [
          "AS","KS","QS","JS","10S","9S","8S","7S","6S","5S","4S","3S","2S",
          "AH","KH","QH","JH","10H","9H","8H","7H","6H","5H","4H","3H","2H",
        ],
      },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });

    const profiles = buildFriendProfilesFromGames(friends, [g1, g2]);
    expect(profiles[0].gamesPlayed).toBe(2);
    expect(profiles[0].avgStartingCards).toBe(26);
  });

  it("AT-16: Selecting a card already in the waste pile is blocked", () => {
    const participants = make5Players([11, 11, 10, 10, 10], 0);
    let game = createStartedGame({
      gameId: "g-at16",
      participants,
      initialHandsByPlayer: { p1: USER_11_HAND_WITH_AS },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });

    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p1", cardId: "AS" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p2", cardId: "10S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p3", cardId: "9S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p4", cardId: "8S" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p5", cardId: "7S" });

    game = dispatchGameAction(game, { type: "ROUND_STARTED", roundNumber: 2, starterId: "p1", isFirstRound: false });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 2, playerId: "p1", cardId: "2C" });

    // p2 tries to play 10S which is in wastePile!
    expect(() =>
      dispatchGameAction(game, {
        type: "CARD_PLAYED",
        roundNumber: 2,
        playerId: "p2",
        cardId: "10S",
      })
    ).toThrow(/waste pile/i);
  });

  it("AT-17: Strategy engine recommends a card purely as advisory without mutating game state", () => {
    const participants = make5Players([11, 11, 10, 10, 10], 0);
    const game = createStartedGame({
      gameId: "g-at17",
      participants,
      initialHandsByPlayer: { p1: USER_11_HAND_WITH_AS },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });

    const beforeEventsCount = game.events.length;
    const rec = generateMoveRecommendation(game, "p1");
    expect(rec).not.toBeNull();
    expect(rec!.suggestedCardId).toBe("AS");
    expect(game.events.length).toBe(beforeEventsCount);
    expect(game.currentTurnPlayerId).toBe("p1");
  });

  it("Undo and move correction deterministically replay the event stream", () => {
    const participants = make5Players([11, 11, 10, 10, 10], 0);
    let game = createStartedGame({
      gameId: "g-undo",
      participants,
      initialHandsByPlayer: { p1: USER_11_HAND_WITH_AS },
      rulesConfig: DEFAULT_RULE_CONFIG,
    });

    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p1", cardId: "AS" });
    game = dispatchGameAction(game, { type: "CARD_PLAYED", roundNumber: 1, playerId: "p2", cardId: "10S" });

    const p2PlayEventId = game.events[game.events.length - 1].id;
    // Correct p2's play from 10S to JS
    game = correctMoveInGame(game, {
      targetEventId: p2PlayEventId,
      correctedCardId: "JS",
      reason: "Misread card",
    });

    expect(game.cardLocations["JS"].location).toBe("ROUND_TABLE");
    expect(game.cardLocations["10S"].location).toBe("UNASSIGNED");
    expect(validateLedgerInvariants(game).valid).toBe(true);

    // Undo the correction marker and JS play
    game = undoLastGameAction(game); // removes MOVE_CORRECTED
    game = undoLastGameAction(game); // removes p2's JS play
    expect(game.currentTurnPlayerId).toBe("p2");
    expect(game.cardLocations["JS"].location).toBe("UNASSIGNED");
  });
});
