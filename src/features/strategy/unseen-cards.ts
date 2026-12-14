import { CardId, GamePlayer, GameState, Suit } from "@/types/game";
import { CANONICAL_DECK, getCard } from "../game/deck";
import {
  getPlayerKnownCards,
  getPlayerKnownCardsOfSuit,
  getUnassignedCardIds,
} from "../game/card-ledger";

export interface UnseenPoolSummary {
  unseenCardIds: CardId[];
  totalUnseenCount: number;
  unseenBySuit: Record<Suit, CardId[]>;
  wasteCardIds: CardId[];
  tableCardIds: CardId[];
  opponentKnowledge: Array<{
    player: GamePlayer;
    knownCardIds: CardId[];
    unknownCount: number;
    inferredVoids: Suit[];
    hasUncertainTransferCards: boolean;
  }>;
}

export function analyzeUnseenPool(state: GameState): UnseenPoolSummary {
  const unseenCardIds = getUnassignedCardIds(state);
  const unseenBySuit: Record<Suit, CardId[]> = {
    spades: [],
    hearts: [],
    diamonds: [],
    clubs: [],
  };

  for (const cardId of unseenCardIds) {
    const suit = getCard(cardId).suit;
    unseenBySuit[suit].push(cardId);
  }

  const tableCardIds = CANONICAL_DECK.filter(
    (c) => state.cardLocations[c.id].location === "ROUND_TABLE"
  ).map((c) => c.id);

  const opponentKnowledge = state.players.map((player) => {
    const knownCardIds = getPlayerKnownCards(state, player.id);
    const unknownCount = Math.max(0, player.currentCardCount - knownCardIds.length);
    const voidsMap = state.inferredSuitVoid[player.id] ?? {};
    const inferredVoids = (Object.keys(voidsMap) as Suit[]).filter(
      (s) => voidsMap[s]
    );

    return {
      player,
      knownCardIds,
      unknownCount,
      inferredVoids,
      hasUncertainTransferCards: Boolean(
        state.hasUncertainTransferCards[player.id]
      ),
    };
  });

  return {
    unseenCardIds,
    totalUnseenCount: unseenCardIds.length,
    unseenBySuit,
    wasteCardIds: [...state.wastePile],
    tableCardIds,
    opponentKnowledge,
  };
}

export function getLegalMovesForPlayer(
  state: GameState,
  playerId: string
): CardId[] {
  const hand = getPlayerKnownCards(state, playerId);
  if (hand.length === 0 || !state.currentRound) return [];

  const round = state.currentRound;
  if (round.plays.length === 0) {
    // Starter can play any card in their hand
    return hand;
  }

  const requiredSuit: Suit = round.isFirstRound
    ? round.leadSuit ?? "spades"
    : round.leadSuit!;
  const matching = getPlayerKnownCardsOfSuit(state, playerId, requiredSuit);
  if (matching.length > 0) {
    return matching;
  }

  // Void in required suit: any card in hand is legal
  return hand;
}
