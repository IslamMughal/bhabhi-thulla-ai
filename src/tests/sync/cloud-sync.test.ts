import { describe, expect, it } from "vitest";
import { CardId, DEFAULT_RULE_CONFIG, GamePlayerSetup } from "@/types/game";
import {
  createStartedGame,
  dispatchGameAction,
} from "@/features/game/game-engine";
import { hashSyncKey, resolveGameMerge } from "@/lib/cloud/postgres";

function makeSampleGame(id = "sync-g1") {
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
  return createStartedGame({
    gameId: id,
    participants,
    initialHandsByPlayer: { p1: hand },
    rulesConfig: DEFAULT_RULE_CONFIG,
  });
}

describe("Cloud sync hashing and conflict resolution", () => {
  it("Deterministically hashes sync keys for owner isolation", () => {
    const h1 = hashSyncKey("BT-1234-5678");
    const h2 = hashSyncKey("  BT-1234-5678 ");
    const h3 = hashSyncKey("BT-9999-0000");
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).toHaveLength(64);
  });

  it("Merges strictly longer event prefix without conflict", () => {
    const cloudGame = makeSampleGame("g-prefix");
    const localGame = dispatchGameAction(cloudGame, {
      type: "CARD_PLAYED",
      roundNumber: 1,
      playerId: "p1",
      cardId: "AS",
    });

    const res = resolveGameMerge(localGame, cloudGame);
    expect(res.conflict).toBeNull();
    expect(res.winner.events.length).toBe(localGame.events.length);
  });

  it("Detects diverging offline edits as a sync conflict", () => {
    const base = makeSampleGame("g-conflict");
    const localBranch = dispatchGameAction(
      base,
      { type: "CARD_PLAYED", roundNumber: 1, playerId: "p1", cardId: "AS" },
      "2026-12-15T08:00:00.000Z"
    );
    const cloudBranch = dispatchGameAction(
      base,
      { type: "CARD_PLAYED", roundNumber: 1, playerId: "p1", cardId: "KS" },
      "2026-12-15T08:05:00.000Z"
    );

    const res = resolveGameMerge(localBranch, cloudBranch);
    expect(res.conflict).not.toBeNull();
    expect(res.conflict!.entityType).toBe("game");
    expect(res.winner.lastSavedAt).toBe("2026-12-15T08:05:00.000Z");
  });
});
