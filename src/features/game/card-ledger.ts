import {
  CardId,
  CardLocation,
  CardOwnershipEvent,
  CardOwnershipState,
  GameState,
  Suit,
} from "@/types/game";
import { CANONICAL_DECK, getCard } from "./deck";

export function createInitialCardLocations(): Record<
  CardId,
  CardOwnershipState
> {
  const map = {} as Record<CardId, CardOwnershipState>;
  for (const card of CANONICAL_DECK) {
    map[card.id] = { location: "UNASSIGNED", ownerPlayerId: null };
  }
  return map;
}

export function getPlayerKnownCards(
  state: Pick<GameState, "cardLocations">,
  playerId: string
): CardId[] {
  return CANONICAL_DECK.filter((c) => {
    const loc = state.cardLocations[c.id];
    return loc.location === "PLAYER_HAND" && loc.ownerPlayerId === playerId;
  }).map((c) => c.id);
}

export function getPlayerKnownCardsOfSuit(
  state: Pick<GameState, "cardLocations">,
  playerId: string,
  suit: Suit
): CardId[] {
  return getPlayerKnownCards(state, playerId).filter(
    (cardId) => getCard(cardId).suit === suit
  );
}

export function isPlayerHandFullyKnown(
  state: Pick<GameState, "cardLocations" | "players">,
  playerId: string
): boolean {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return false;
  const knownCount = getPlayerKnownCards(state, playerId).length;
  return knownCount === player.currentCardCount;
}

export function getTableCardIds(
  state: Pick<GameState, "cardLocations">
): CardId[] {
  return CANONICAL_DECK.filter(
    (c) => state.cardLocations[c.id].location === "ROUND_TABLE"
  ).map((c) => c.id);
}

export function getUnassignedCardIds(
  state: Pick<GameState, "cardLocations">
): CardId[] {
  return CANONICAL_DECK.filter(
    (c) => state.cardLocations[c.id].location === "UNASSIGNED"
  ).map((c) => c.id);
}

/**
 * Returns cards eligible to be selected for a specific player's play.
 * - If player's hand is fully known: ONLY their known cards.
 * - If player's hand is partially known: their known cards + UNASSIGNED cards.
 * - Cards in WASTE_PILE, ROUND_TABLE, or another player's hand are strictly excluded.
 */
export function getSelectableCardsForPlayer(
  state: Pick<GameState, "cardLocations" | "players">,
  playerId: string
): {
  knownCards: CardId[];
  unassignedCards: CardId[];
  isHandFullyKnown: boolean;
} {
  const knownCards = getPlayerKnownCards(state, playerId);
  const fullyKnown = isPlayerHandFullyKnown(state, playerId);
  const unassignedCards = fullyKnown ? [] : getUnassignedCardIds(state);
  return {
    knownCards,
    unassignedCards,
    isHandFullyKnown: fullyKnown,
  };
}

export function moveCardInLedger(
  cardLocations: Record<CardId, CardOwnershipState>,
  cardId: CardId,
  toLocation: CardLocation,
  toOwnerId: string | null,
  context: {
    gameId: string;
    reason: string;
    eventId: string;
    createdAt: string;
  }
): CardOwnershipEvent {
  const current = cardLocations[cardId];
  const ownershipEvent: CardOwnershipEvent = {
    id: `${context.eventId}-${cardId}-${Math.random().toString(36).slice(2, 7)}`,
    gameId: context.gameId,
    cardId,
    fromLocation: current.location,
    fromOwnerId: current.ownerPlayerId,
    toLocation,
    toOwnerId,
    reason: context.reason,
    eventId: context.eventId,
    createdAt: context.createdAt,
  };

  cardLocations[cardId] = {
    location: toLocation,
    ownerPlayerId: toOwnerId,
  };

  return ownershipEvent;
}

export interface DiscrepancyReport {
  valid: boolean;
  totalPlayerCardCounts: number;
  wasteCount: number;
  tableCount: number;
  totalInPlayAndWaste: number;
  knownHandCountsExceedPlayerCount: Array<{
    playerId: string;
    knownCount: number;
    declaredCount: number;
  }>;
  duplicateOrMissingMessages: string[];
}

export function validateLedgerInvariants(state: GameState): DiscrepancyReport {
  const messages: string[] = [];
  const totalPlayerCardCounts = state.players.reduce(
    (sum, p) => sum + p.currentCardCount,
    0
  );
  const tableCards = getTableCardIds(state);
  const wasteCount = state.wastePile.length;
  const totalInPlayAndWaste =
    totalPlayerCardCounts + tableCards.length + wasteCount;

  if (totalInPlayAndWaste !== 52) {
    messages.push(
      `Card total imbalance: player hands (${totalPlayerCardCounts}) + table (${tableCards.length}) + waste (${wasteCount}) = ${totalInPlayAndWaste}, expected 52.`
    );
  }

  const knownHandCountsExceedPlayerCount: Array<{
    playerId: string;
    knownCount: number;
    declaredCount: number;
  }> = [];

  for (const player of state.players) {
    const knownCount = getPlayerKnownCards(state, player.id).length;
    if (knownCount > player.currentCardCount) {
      knownHandCountsExceedPlayerCount.push({
        playerId: player.id,
        knownCount,
        declaredCount: player.currentCardCount,
      });
      messages.push(
        `${player.displayNameSnapshot} has ${knownCount} known cards, exceeding declared count ${player.currentCardCount}.`
      );
    }
  }

  // Verify every card in wastePile matches cardLocations === WASTE_PILE
  for (const cardId of state.wastePile) {
    if (state.cardLocations[cardId].location !== "WASTE_PILE") {
      messages.push(`Card ${cardId} is in wastePile array but ledger says ${state.cardLocations[cardId].location}.`);
    }
  }

  const unassignedCount = getUnassignedCardIds(state).length;
  const unknownHeldCount = state.players.reduce((sum, p) => {
    const known = getPlayerKnownCards(state, p.id).length;
    return sum + (p.currentCardCount - known);
  }, 0);

  if (unassignedCount !== unknownHeldCount) {
    messages.push(
      `Unassigned deck cards (${unassignedCount}) do not match unknown cards held by players (${unknownHeldCount}).`
    );
  }

  return {
    valid: messages.length === 0,
    totalPlayerCardCounts,
    wasteCount,
    tableCount: tableCards.length,
    totalInPlayAndWaste,
    knownHandCountsExceedPlayerCount,
    duplicateOrMissingMessages: messages,
  };
}
