import {
  CardId,
  GameState,
  LegalFollowStatus,
  RoundPlay,
  RoundState,
  Suit,
} from "@/types/game";
import { compareRequiredSuitStrength, getCard } from "./deck";
import {
  getPlayerKnownCardsOfSuit,
  getTableCardIds,
  isPlayerHandFullyKnown,
  moveCardInLedger,
} from "./card-ledger";
import { getRoundTurnOrder, resolveStarterPlayerId } from "./turn-order";

export function findHighestRequiredSuitPlay(
  plays: RoundPlay[],
  requiredSuit: Suit
): RoundPlay {
  const matching = plays.filter((p) => getCard(p.cardId).suit === requiredSuit);
  if (matching.length === 0) {
    throw new Error(`No plays of required suit ${requiredSuit} found in round.`);
  }
  return matching.reduce((best, curr) =>
    compareRequiredSuitStrength(curr.cardId, best.cardId) > 0 ? curr : best
  );
}

export function validateCardPlay(
  state: GameState,
  playerId: string,
  cardId: CardId,
  isOverride = false
): {
  valid: boolean;
  error?: string;
  legalFollowStatus: LegalFollowStatus;
  triggersThulla: boolean;
} {
  if (state.phase !== "PLAYING_ROUND" || !state.currentRound) {
    return {
      valid: false,
      error: "No active round is currently awaiting a play.",
      legalFollowStatus: "VALID",
      triggersThulla: false,
    };
  }

  if (state.currentTurnPlayerId !== playerId) {
    const expected = state.players.find(
      (p) => p.id === state.currentTurnPlayerId
    );
    return {
      valid: false,
      error: `It is ${expected?.displayNameSnapshot ?? "another player"}'s turn.`,
      legalFollowStatus: "VALID",
      triggersThulla: false,
    };
  }

  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.status !== "ACTIVE" || player.currentCardCount <= 0) {
    return {
      valid: false,
      error: "Selected player is not active or has no cards remaining.",
      legalFollowStatus: "VALID",
      triggersThulla: false,
    };
  }

  const cardState = state.cardLocations[cardId];
  if (!cardState) {
    return {
      valid: false,
      error: `Unknown card ${cardId}.`,
      legalFollowStatus: "VALID",
      triggersThulla: false,
    };
  }

  if (cardState.location === "WASTE_PILE") {
    return {
      valid: false,
      error: `Card ${cardId} is already in the waste pile and cannot be played again.`,
      legalFollowStatus: "VALID",
      triggersThulla: false,
    };
  }

  if (cardState.location === "ROUND_TABLE") {
    return {
      valid: false,
      error: `Card ${cardId} is already on the table in the current round.`,
      legalFollowStatus: "VALID",
      triggersThulla: false,
    };
  }

  if (
    cardState.location === "PLAYER_HAND" &&
    cardState.ownerPlayerId !== playerId
  ) {
    const owner = state.players.find((p) => p.id === cardState.ownerPlayerId);
    return {
      valid: false,
      error: `Card ${cardId} is recorded in ${owner?.displayNameSnapshot ?? "another player"}'s hand.`,
      legalFollowStatus: "VALID",
      triggersThulla: false,
    };
  }

  const fullyKnown = isPlayerHandFullyKnown(state, playerId);
  if (fullyKnown && cardState.location === "UNASSIGNED") {
    return {
      valid: false,
      error: `${player.displayNameSnapshot}'s hand is fully known, and ${cardId} is not in their hand.`,
      legalFollowStatus: "VALID",
      triggersThulla: false,
    };
  }

  const round = state.currentRound;
  const playedCard = getCard(cardId);

  // First round special rules (Section 5.2)
  if (round.isFirstRound) {
    if (round.plays.length === 0) {
      // Starter leads first round
      return {
        valid: true,
        legalFollowStatus: "VALID",
        triggersThulla: false,
      };
    }

    const requiredSuit: Suit = round.leadSuit ?? "spades";
    if (playedCard.suit === requiredSuit) {
      return {
        valid: true,
        legalFollowStatus: fullyKnown ? "VALID" : "UNCERTAIN_UNKNOWN_HAND",
        triggersThulla: false,
      };
    }

    // Off-suit in round 1: check if player is known to hold spades
    const knownSpades = getPlayerKnownCardsOfSuit(state, playerId, requiredSuit);
    if (knownSpades.length > 0 && !isOverride) {
      return {
        valid: false,
        error: `${player.displayNameSnapshot} is known to have ${requiredSuit} and must follow suit in the first round.`,
        legalFollowStatus: "VALID",
        triggersThulla: false,
      };
    }

    // First-round grace rule: no Thulla awarded even when off-suit
    return {
      valid: true,
      legalFollowStatus: isOverride
        ? "OVERRIDE"
        : fullyKnown
          ? "FIRST_ROUND_NO_SPADE"
          : "UNCERTAIN_UNKNOWN_HAND",
      triggersThulla: false,
    };
  }

  // Normal round
  if (round.plays.length === 0) {
    // Starter sets lead suit
    return {
      valid: true,
      legalFollowStatus: "VALID",
      triggersThulla: false,
    };
  }

  const leadSuit = round.leadSuit!;
  if (playedCard.suit === leadSuit) {
    return {
      valid: true,
      legalFollowStatus: fullyKnown ? "VALID" : "UNCERTAIN_UNKNOWN_HAND",
      triggersThulla: false,
    };
  }

  // Off-suit play in normal round
  const knownRequiredCards = getPlayerKnownCardsOfSuit(
    state,
    playerId,
    leadSuit
  );
  if (knownRequiredCards.length > 0 && !isOverride) {
    return {
      valid: false,
      error: `${player.displayNameSnapshot} has ${leadSuit} in their known hand and must follow suit.`,
      legalFollowStatus: "VALID",
      triggersThulla: false,
    };
  }

  return {
    valid: true,
    legalFollowStatus: isOverride ? "OVERRIDE" : "THULLA",
    triggersThulla: true,
  };
}

export function startRoundInState(
  state: GameState,
  roundNumber: number,
  starterId: string,
  isFirstRound: boolean
): RoundState {
  const expectedOrder = getRoundTurnOrder(
    state.players,
    starterId,
    state.rulesConfig.turnDirection
  );

  const starterStats = state.playerStats[starterId];
  if (starterStats) {
    starterStats.roundsStarted += 1;
  }

  return {
    roundNumber,
    isFirstRound,
    starterPlayerId: starterId,
    leadSuit: isFirstRound ? "spades" : null,
    plays: [],
    expectedPlayerIds: expectedOrder.map((p) => p.id),
    pendingThulla: null,
    status: "AWAITING_PLAY",
    outcome: null,
    recipientPlayerId: null,
    nextStarterPlayerId: null,
  };
}

export function finalizeEmptyHandsAndCheckGameEnd(
  state: GameState,
  context: { eventId: string; createdAt: string }
): void {
  for (const player of state.players) {
    if (player.status === "ACTIVE" && player.currentCardCount === 0) {
      player.status = "SAFE";
      const orderNum = state.safeOrderIds.length + 1;
      player.safeOrder = orderNum;
      state.safeOrderIds.push(player.id);
    }
  }

  const remainingActive = state.players.filter((p) => p.status === "ACTIVE");
  if (remainingActive.length <= 1) {
    const bhabhi = remainingActive[0] ?? null;
    if (bhabhi) {
      bhabhi.status = "BHABHI";
      state.bhabhiPlayerId = bhabhi.id;
    }
    state.status = "COMPLETED";
    state.phase = "GAME_OVER";
    state.endedAt = context.createdAt;
    state.currentTurnPlayerId = null;
    state.nextRoundStarterId = null;
  }
}

export function resolveNoThullaRoundCompletion(
  state: GameState,
  context: { eventId: string; createdAt: string }
): void {
  const round = state.currentRound;
  if (!round) return;

  const leadSuit: Suit = round.leadSuit ?? "spades";
  const highestPlay = findHighestRequiredSuitPlay(round.plays, leadSuit);
  const tableCards = getTableCardIds(state);

  for (const cardId of tableCards) {
    const ev = moveCardInLedger(
      state.cardLocations,
      cardId,
      "WASTE_PILE",
      null,
      {
        gameId: state.id,
        reason: `ROUND_${round.roundNumber}_WASTE`,
        eventId: context.eventId,
        createdAt: context.createdAt,
      }
    );
    state.ownershipEvents.push(ev);
    if (!state.wastePile.includes(cardId)) {
      state.wastePile.push(cardId);
    }
  }

  round.status = "COMPLETED";
  round.outcome = "WASTE";

  finalizeEmptyHandsAndCheckGameEnd(state, context);

  if (state.phase !== "GAME_OVER") {
    const nextStarterId = resolveStarterPlayerId(
      state.players,
      highestPlay.playerId,
      round.starterPlayerId,
      state.rulesConfig
    );
    round.nextStarterPlayerId = nextStarterId;
    state.nextRoundStarterId = nextStarterId;
    state.currentTurnPlayerId = null;
    state.lastRoundHadPilePickup = false;
    state.transfersThisPreRound = 0;
    state.phase = "PRE_ROUND";
  }

  state.roundHistory.push(round);
  state.currentRound = null;
}
