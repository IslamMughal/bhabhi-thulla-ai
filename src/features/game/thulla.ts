import { CardId, GameState } from "@/types/game";
import { getCard } from "./deck";
import { moveCardInLedger } from "./card-ledger";
import { finalizeEmptyHandsAndCheckGameEnd } from "./round-resolution";
import { resolveStarterPlayerId } from "./turn-order";

export function confirmThullaInState(
  state: GameState,
  params: {
    thullaPlayerId: string;
    recipientId: string;
    thullaCardId: CardId;
    tableCardIds: CardId[];
  },
  context: { eventId: string; createdAt: string }
): void {
  const round = state.currentRound;
  if (!round || round.status !== "AWAITING_THULLA_CONFIRMATION") {
    throw new Error("No pending Thulla awaiting confirmation.");
  }

  const recipient = state.players.find((p) => p.id === params.recipientId);
  if (!recipient) {
    throw new Error(`Thulla recipient not found: ${params.recipientId}`);
  }

  // Verify every table card is currently on ROUND_TABLE
  const uniqueCards = Array.from(new Set(params.tableCardIds));
  for (const cardId of uniqueCards) {
    const loc = state.cardLocations[cardId];
    if (loc.location !== "ROUND_TABLE") {
      throw new Error(
        `Card ${cardId} is not on the round table (status: ${loc.location}).`
      );
    }
  }

  // Transfer complete table pile (including Thulla card) to recipient's known hand
  for (const cardId of uniqueCards) {
    const ev = moveCardInLedger(
      state.cardLocations,
      cardId,
      "PLAYER_HAND",
      recipient.id,
      {
        gameId: state.id,
        reason: `THULLA_ROUND_${round.roundNumber}_TRANSFER`,
        eventId: context.eventId,
        createdAt: context.createdAt,
      }
    );
    state.ownershipEvents.push(ev);

    // If recipient previously had an inferred suit void for this card's suit, clear it
    const cardSuit = getCard(cardId).suit;
    if (state.inferredSuitVoid[recipient.id]?.[cardSuit]) {
      delete state.inferredSuitVoid[recipient.id][cardSuit];
    }
  }

  recipient.currentCardCount += uniqueCards.length;

  // Update stats
  const giverStats = state.playerStats[params.thullaPlayerId];
  if (giverStats) {
    giverStats.thullaGiven += 1;
  }
  const recipientStats = state.playerStats[recipient.id];
  if (recipientStats) {
    recipientStats.thullaReceived += 1;
  }

  round.status = "COMPLETED";
  round.outcome = "THULLA";
  round.recipientPlayerId = recipient.id;
  round.pendingThulla = null;

  // Now resolve safe players (recipient just gained cards so remains active,
  // while another player who played their last card earlier & didn't receive Thulla becomes safe!)
  finalizeEmptyHandsAndCheckGameEnd(state, context);

  if (state.phase !== "GAME_OVER") {
    const nextStarterId = resolveStarterPlayerId(
      state.players,
      recipient.id,
      round.starterPlayerId,
      state.rulesConfig
    );
    round.nextStarterPlayerId = nextStarterId;
    state.nextRoundStarterId = nextStarterId;
    state.currentTurnPlayerId = null;
    state.lastRoundHadPilePickup = true;
    state.transfersThisPreRound = 0;
    state.phase = "PRE_ROUND";
  }

  state.roundHistory.push(round);
  state.currentRound = null;
}
