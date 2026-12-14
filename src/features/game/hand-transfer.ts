import { CardId, GameState, TransferRecord } from "@/types/game";
import { getPlayerKnownCards, moveCardInLedger } from "./card-ledger";
import { getCard } from "./deck";
import { resolveStarterPlayerId } from "./turn-order";

export function canPerformVoluntaryTransfer(
  state: GameState,
  requesterId: string,
  giverId: string
): { allowed: boolean; reason?: string } {
  if (state.status !== "IN_PROGRESS" || state.phase !== "PRE_ROUND") {
    return {
      allowed: false,
      reason: "Voluntary hand transfers can only occur before a new round starts.",
    };
  }

  if (requesterId === giverId) {
    return {
      allowed: false,
      reason: "A player cannot request cards from themselves.",
    };
  }

  if (
    state.rulesConfig.transferTiming === "AFTER_PILE_PICKUP_ONLY" &&
    !state.lastRoundHadPilePickup
  ) {
    return {
      allowed: false,
      reason:
        "Current rule settings allow voluntary transfers only immediately after a Thulla pile pickup.",
    };
  }

  if (
    state.transfersThisPreRound >= state.rulesConfig.maxTransfersPerPreRound
  ) {
    return {
      allowed: false,
      reason: `Maximum of ${state.rulesConfig.maxTransfersPerPreRound} completed transfer(s) allowed per pre-round window.`,
    };
  }

  const requester = state.players.find((p) => p.id === requesterId);
  const giver = state.players.find((p) => p.id === giverId);

  if (!requester || requester.status !== "ACTIVE") {
    return {
      allowed: false,
      reason: "Requester must be an active player.",
    };
  }

  if (!giver || giver.status !== "ACTIVE" || giver.currentCardCount <= 0) {
    return {
      allowed: false,
      reason: "Giver must be an active player holding at least 1 card.",
    };
  }

  return { allowed: true };
}

export function applyTransferAccepted(
  state: GameState,
  params: {
    requesterId: string;
    giverId: string;
    revealedCardIds?: CardId[];
  },
  context: { eventId: string; createdAt: string }
): void {
  const check = canPerformVoluntaryTransfer(
    state,
    params.requesterId,
    params.giverId
  );
  if (!check.allowed) {
    throw new Error(check.reason ?? "Voluntary transfer not allowed.");
  }

  const requester = state.players.find((p) => p.id === params.requesterId)!;
  const giver = state.players.find((p) => p.id === params.giverId)!;

  const requesterBeforeCount = requester.currentCardCount;
  const giverBeforeCount = giver.currentCardCount;

  // Move any revealed unassigned cards first if user entered them
  const knownGiverCards = getPlayerKnownCards(state, giver.id);
  const transferredKnownCards: CardId[] = [...knownGiverCards];

  if (params.revealedCardIds && params.revealedCardIds.length > 0) {
    for (const cardId of params.revealedCardIds) {
      if (!transferredKnownCards.includes(cardId)) {
        const loc = state.cardLocations[cardId];
        if (loc.location !== "UNASSIGNED") {
          throw new Error(
            `Revealed transfer card ${cardId} is not unassigned (${loc.location}).`
          );
        }
        transferredKnownCards.push(cardId);
      }
    }
  }

  if (transferredKnownCards.length > giverBeforeCount) {
    throw new Error(
      `Known transferred cards (${transferredKnownCards.length}) exceed giver's hand count (${giverBeforeCount}).`
    );
  }

  for (const cardId of transferredKnownCards) {
    const ev = moveCardInLedger(
      state.cardLocations,
      cardId,
      "PLAYER_HAND",
      requester.id,
      {
        gameId: state.id,
        reason: `VOLUNTARY_TRANSFER_FROM_${giver.id}_TO_${requester.id}`,
        eventId: context.eventId,
        createdAt: context.createdAt,
      }
    );
    state.ownershipEvents.push(ev);

    const cardSuit = getCard(cardId).suit;
    if (state.inferredSuitVoid[requester.id]?.[cardSuit]) {
      delete state.inferredSuitVoid[requester.id][cardSuit];
    }
  }

  const unknownCardsTransferred = giverBeforeCount - transferredKnownCards.length;
  if (unknownCardsTransferred > 0) {
    // Requester gained unknown cards, so any previous suit-void inference for requester is invalidated
    state.inferredSuitVoid[requester.id] = {};
    state.hasUncertainTransferCards[requester.id] = true;
  }

  requester.currentCardCount += giverBeforeCount;
  giver.currentCardCount = 0;
  giver.status = "SAFE";
  const safeOrderNum = state.safeOrderIds.length + 1;
  giver.safeOrder = safeOrderNum;
  state.safeOrderIds.push(giver.id);

  // Update stats
  state.playerStats[requester.id].transfersRequested += 1;
  state.playerStats[giver.id].transfersAccepted += 1;

  state.transfersThisPreRound += 1;

  const record: TransferRecord = {
    id: context.eventId,
    roundNumberAfter: state.roundHistory.length,
    requesterId: requester.id,
    giverId: giver.id,
    status: "ACCEPTED",
    transferredKnownCardIds: transferredKnownCards,
    transferredTotalCount: giverBeforeCount,
    requesterBeforeCount,
    requesterAfterCount: requester.currentCardCount,
    giverBeforeCount,
    giverAfterCount: 0,
    createdAt: context.createdAt,
  };
  state.transferHistory.push(record);

  // Check if only 1 active player remains (OQ-10)
  const remainingActive = state.players.filter((p) => p.status === "ACTIVE");
  if (
    state.rulesConfig.endOnSingleActiveAfterTransfer &&
    remainingActive.length <= 1
  ) {
    const bhabhi = remainingActive[0] ?? null;
    if (bhabhi) {
      bhabhi.status = "BHABHI";
      state.bhabhiPlayerId = bhabhi.id;
    }
    state.status = "COMPLETED";
    state.phase = "GAME_OVER";
    state.endedAt = context.createdAt;
    state.nextRoundStarterId = null;
    state.currentTurnPlayerId = null;
    return;
  }

  // If the giver happened to be the nextRoundStarter, advance starter to next active player
  if (state.nextRoundStarterId === giver.id) {
    state.nextRoundStarterId = resolveStarterPlayerId(
      state.players,
      giver.id,
      null,
      state.rulesConfig
    );
  }
}

export function applyTransferRejected(
  state: GameState,
  params: { requesterId: string; giverId: string },
  context: { eventId: string; createdAt: string }
): void {
  const requester = state.players.find((p) => p.id === params.requesterId);
  const giver = state.players.find((p) => p.id === params.giverId);
  if (!requester || !giver) {
    throw new Error("Invalid requester or giver for transfer rejection.");
  }

  state.playerStats[requester.id].transfersRequested += 1;
  state.playerStats[giver.id].transfersRejected += 1;

  const record: TransferRecord = {
    id: context.eventId,
    roundNumberAfter: state.roundHistory.length,
    requesterId: requester.id,
    giverId: giver.id,
    status: "REJECTED",
    transferredKnownCardIds: [],
    transferredTotalCount: 0,
    requesterBeforeCount: requester.currentCardCount,
    requesterAfterCount: requester.currentCardCount,
    giverBeforeCount: giver.currentCardCount,
    giverAfterCount: giver.currentCardCount,
    createdAt: context.createdAt,
  };
  state.transferHistory.push(record);
}
