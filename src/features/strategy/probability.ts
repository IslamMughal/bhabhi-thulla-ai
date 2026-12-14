import { CardId, GameState, Suit } from "@/types/game";
import { compareRequiredSuitStrength, getCard } from "../game/deck";
import { getPlayerKnownCardsOfSuit } from "../game/card-ledger";
import { UnseenPoolSummary } from "./unseen-cards";

/**
 * Computes P(player holds 0 of targetCards) using hypergeometric sampling
 * without replacement: C(N - K, n) / C(N, n).
 */
export function probZeroMatches(
  totalUnseen: number,
  targetInUnseen: number,
  playerUnknownCount: number
): number {
  if (playerUnknownCount <= 0) return 1;
  if (targetInUnseen <= 0) return 1;
  if (totalUnseen <= 0) return 1;
  if (playerUnknownCount > totalUnseen - targetInUnseen) return 0;

  let prob = 1;
  for (let i = 0; i < playerUnknownCount; i++) {
    prob *= (totalUnseen - targetInUnseen - i) / (totalUnseen - i);
  }
  return Math.max(0, Math.min(1, prob));
}

export function probAtLeastOneMatch(
  totalUnseen: number,
  targetInUnseen: number,
  playerUnknownCount: number
): number {
  return 1 - probZeroMatches(totalUnseen, targetInUnseen, playerUnknownCount);
}

/**
 * Estimates probability that a specific unplayed opponent is void in `suit`
 * (meaning if they act in this normal round, they will trigger a Thulla).
 */
export function estimateOpponentVoidProbability(
  state: GameState,
  unseen: UnseenPoolSummary,
  opponentId: string,
  suit: Suit
): { probVoid: number; source: "KNOWN" | "INFERRED" | "ESTIMATED" } {
  const info = unseen.opponentKnowledge.find((k) => k.player.id === opponentId);
  if (!info) return { probVoid: 0, source: "ESTIMATED" };

  // Check known cards first
  const knownOfSuit = getPlayerKnownCardsOfSuit(state, opponentId, suit);
  if (knownOfSuit.length > 0) {
    return { probVoid: 0, source: "KNOWN" };
  }

  // If hand is fully known and has 0 of suit
  if (info.unknownCount === 0) {
    return { probVoid: 1, source: "KNOWN" };
  }

  // Check inferred suit exhaustion
  if (info.inferredVoids.includes(suit) && !info.hasUncertainTransferCards) {
    return { probVoid: 0.95, source: "INFERRED" };
  }

  const unseenOfSuitCount = unseen.unseenBySuit[suit].length;
  const probVoid = probZeroMatches(
    unseen.totalUnseenCount,
    unseenOfSuitCount,
    info.unknownCount
  );

  return { probVoid, source: "ESTIMATED" };
}

/**
 * Estimates probability that at least one unplayed opponent in the current round
 * holds a card of `suit` strictly higher than `candidateCardId`.
 */
export function estimateOvertakeProbability(
  state: GameState,
  unseen: UnseenPoolSummary,
  unplayedOpponentIds: string[],
  candidateCardId: CardId,
  suit: Suit
): number {
  if (unplayedOpponentIds.length === 0) return 0;

  // First check known opponent hands
  for (const oppId of unplayedOpponentIds) {
    const knownSuitCards = getPlayerKnownCardsOfSuit(state, oppId, suit);
    if (
      knownSuitCards.some(
        (c) => compareRequiredSuitStrength(c, candidateCardId) > 0
      )
    ) {
      return 1;
    }
  }

  const higherUnseen = unseen.unseenBySuit[suit].filter(
    (c) => compareRequiredSuitStrength(c, candidateCardId) > 0
  );
  if (higherUnseen.length === 0) return 0;

  let probNoneHaveHigher = 1;
  for (const oppId of unplayedOpponentIds) {
    const info = unseen.opponentKnowledge.find((k) => k.player.id === oppId);
    if (!info || info.unknownCount === 0) continue;
    if (info.inferredVoids.includes(suit) && !info.hasUncertainTransferCards) {
      continue;
    }

    const pZero = probZeroMatches(
      unseen.totalUnseenCount,
      higherUnseen.length,
      info.unknownCount
    );
    probNoneHaveHigher *= pZero;
  }

  return Math.max(0, Math.min(1, 1 - probNoneHaveHigher));
}

/**
 * Estimates probability that at least one unplayed opponent triggers a Thulla
 * on `suit` before the round completes.
 */
export function estimateAnyLaterThullaProbability(
  state: GameState,
  unseen: UnseenPoolSummary,
  unplayedOpponentIds: string[],
  suit: Suit
): {
  probThulla: number;
  hasInferredVoidOpponent: boolean;
  hasKnownVoidOpponent: boolean;
} {
  if (unplayedOpponentIds.length === 0) {
    return {
      probThulla: 0,
      hasInferredVoidOpponent: false,
      hasKnownVoidOpponent: false,
    };
  }

  let probNoThulla = 1;
  let hasInferredVoidOpponent = false;
  let hasKnownVoidOpponent = false;

  for (const oppId of unplayedOpponentIds) {
    const res = estimateOpponentVoidProbability(state, unseen, oppId, suit);
    if (res.source === "KNOWN" && res.probVoid === 1) {
      hasKnownVoidOpponent = true;
    }
    if (res.source === "INFERRED") {
      hasInferredVoidOpponent = true;
    }
    probNoThulla *= 1 - res.probVoid;
  }

  return {
    probThulla: Math.max(0, Math.min(1, 1 - probNoThulla)),
    hasInferredVoidOpponent,
    hasKnownVoidOpponent,
  };
}
