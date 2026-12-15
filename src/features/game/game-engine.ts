import {
  BotGameConfig,
  CardId,
  GameEvent,
  GameEventPayload,
  GameMode,
  GamePlayer,
  GamePlayerSetup,
  GameState,
  PlayerGameStats,
  RuleConfig,
} from "@/types/game";
import { ACE_OF_SPADES, getCard } from "./deck";
import {
  createInitialCardLocations,
  getTableCardIds,
  moveCardInLedger,
} from "./card-ledger";
import {
  findHighestRequiredSuitPlay,
  resolveNoThullaRoundCompletion,
  startRoundInState,
  validateCardPlay,
} from "./round-resolution";
import { confirmThullaInState } from "./thulla";
import {
  applyTransferAccepted,
  applyTransferRejected,
} from "./hand-transfer";
import { getRoundTurnOrder } from "./turn-order";

export interface SetupValidationInput {
  participants: GamePlayerSetup[];
  initialHandsByPlayer: Record<string, CardId[]>;
  rulesConfig: RuleConfig;
}

export interface SetupValidationResult {
  valid: boolean;
  errors: string[];
  totalCards: number;
  discrepancy: number;
  aceOfSpadesOwnerId: string | null;
}

export function validateGameSetup(
  input: SetupValidationInput
): SetupValidationResult {
  const errors: string[] = [];
  const { participants, initialHandsByPlayer } = input;

  if (participants.length < 2) {
    errors.push("At least 2 participants are required.");
  }

  const totalCards = participants.reduce(
    (sum, p) => sum + (Number.isFinite(p.initialCardCount) ? p.initialCardCount : 0),
    0
  );
  const discrepancy = totalCards - 52;

  if (totalCards !== 52) {
    if (discrepancy > 0) {
      errors.push(
        `Total card count is ${totalCards} (+${discrepancy} too many). Must equal exactly 52.`
      );
    } else {
      errors.push(
        `Total card count is ${totalCards} (${Math.abs(discrepancy)} short). Must equal exactly 52.`
      );
    }
  }

  for (const p of participants) {
    if (!p.displayName.trim()) {
      errors.push(`Seat ${p.seatIndex + 1} needs a player name.`);
    }
    if (p.initialCardCount < 1) {
      errors.push(`${p.displayName || "Player"} must have at least 1 card.`);
    }
  }

  // Check duplicate initial cards & user hand match
  const seenCards = new Map<CardId, string>();
  let aceOfSpadesOwnerId: string | null = null;

  for (const p of participants) {
    const cards = initialHandsByPlayer[p.id] ?? [];
    if (p.isUser && cards.length !== p.initialCardCount) {
      errors.push(
        `Your selected hand has ${cards.length} cards, expected ${p.initialCardCount}.`
      );
    }
    if (!p.isUser && cards.length > p.initialCardCount) {
      errors.push(
        `${p.displayName} has ${cards.length} known cards assigned, exceeding count ${p.initialCardCount}.`
      );
    }
    for (const cardId of cards) {
      if (seenCards.has(cardId)) {
        errors.push(
          `Duplicate card ${cardId} assigned to multiple players (${seenCards.get(cardId)} and ${p.displayName}).`
        );
      } else {
        seenCards.set(cardId, p.displayName);
      }
      if (cardId === ACE_OF_SPADES) {
        aceOfSpadesOwnerId = p.id;
      }
    }
    if (p.hasAceOfSpades && !aceOfSpadesOwnerId) {
      aceOfSpadesOwnerId = p.id;
    }
  }

  // Ensure hasAceOfSpades flag matches card assignment if A♠ was placed in someone's hand
  if (seenCards.has(ACE_OF_SPADES)) {
    const cardOwner = participants.find((p) =>
      (initialHandsByPlayer[p.id] ?? []).includes(ACE_OF_SPADES)
    );
    if (cardOwner) {
      aceOfSpadesOwnerId = cardOwner.id;
    }
  }

  if (!aceOfSpadesOwnerId) {
    errors.push(
      "Ace of Spades (A♠) holder must be identified before starting the game."
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    totalCards,
    discrepancy,
    aceOfSpadesOwnerId,
  };
}

function createEmptyPlayerStats(): PlayerGameStats {
  return {
    thullaGiven: 0,
    thullaReceived: 0,
    roundsStarted: 0,
    cardsPlayed: 0,
    transfersRequested: 0,
    transfersAccepted: 0,
    transfersRejected: 0,
    offSuitPlays: 0,
    highCardsPlayedEarly: 0,
    leadSuits: {},
  };
}

export function createEvent(
  gameId: string,
  sequenceNo: number,
  payload: GameEventPayload,
  createdAt = new Date().toISOString()
): GameEvent {
  return {
    id: `ev-${gameId}-${sequenceNo}-${Math.random().toString(36).slice(2, 7)}`,
    gameId,
    sequenceNo,
    type: payload.type,
    payload,
    createdAt,
  };
}

export function createInitialEmptyState(
  gameId: string,
  rulesConfig: RuleConfig,
  createdAt: string
): GameState {
  return {
    id: gameId,
    status: "SETUP",
    phase: "PRE_ROUND",
    startedAt: createdAt,
    endedAt: null,
    rulesConfig,
    notes: "",
    players: [],
    cardLocations: createInitialCardLocations(),
    wastePile: [],
    currentRound: null,
    roundHistory: [],
    currentTurnPlayerId: null,
    nextRoundStarterId: null,
    lastRoundHadPilePickup: false,
    transfersThisPreRound: 0,
    transferHistory: [],
    bhabhiPlayerId: null,
    safeOrderIds: [],
    inferredSuitVoid: {},
    hasUncertainTransferCards: {},
    playerStats: {},
    events: [],
    ownershipEvents: [],
    recommendations: [],
    lastSavedAt: createdAt,
  };
}

export function cloneGameState(state: GameState): GameState {
  return structuredClone(state);
}

/**
 * Pure deterministic reducer that applies one validated GameEvent to a GameState.
 */
export function applyGameEvent(
  prevState: GameState | null,
  event: GameEvent
): GameState {
  const payload = event.payload;

  if (payload.type === "GAME_CREATED") {
    const state = createInitialEmptyState(
      payload.gameId,
      payload.rulesConfig,
      event.createdAt
    );

    const players: GamePlayer[] = [...payload.participants]
      .sort((a, b) => a.seatIndex - b.seatIndex)
      .map((p) => ({
        id: p.id,
        friendId: p.friendId,
        isUser: p.isUser,
        isBot: p.isBot,
        botDifficulty: p.botDifficulty,
        displayNameSnapshot: p.displayName,
        avatarSnapshot: p.avatar,
        seatIndex: p.seatIndex,
        initialCardCount: p.initialCardCount,
        currentCardCount: p.initialCardCount,
        status: "ACTIVE",
        safeOrder: null,
        hasAceOfSpades: p.hasAceOfSpades,
      }));

    state.gameMode = payload.gameMode ?? "PHYSICAL_TRACKER";
    state.botConfig = payload.botConfig;
    state.players = players;
    state.status = "IN_PROGRESS";
    for (const p of players) {
      state.playerStats[p.id] = createEmptyPlayerStats();
      state.inferredSuitVoid[p.id] = {};
      state.hasUncertainTransferCards[p.id] = false;
    }

    const aceHolder = players.find((p) => p.hasAceOfSpades);
    if (aceHolder) {
      state.nextRoundStarterId = aceHolder.id;
    }

    state.events.push(event);
    state.lastSavedAt = event.createdAt;
    return state;
  }

  if (!prevState) {
    throw new Error(`Cannot apply ${payload.type} without an initialized state.`);
  }

  const state = cloneGameState(prevState);
  const context = { eventId: event.id, createdAt: event.createdAt };

  switch (payload.type) {
    case "INITIAL_HAND_ENTERED": {
      const player = state.players.find((p) => p.id === payload.playerId);
      if (!player) {
        throw new Error(`Player not found for initial hand: ${payload.playerId}`);
      }

      for (const cardId of payload.cardIds) {
        const current = state.cardLocations[cardId];
        if (
          current.location !== "UNASSIGNED" &&
          !(
            current.location === "PLAYER_HAND" &&
            current.ownerPlayerId === player.id
          )
        ) {
          throw new Error(
            `Duplicate card ${cardId}: already assigned to ${current.location} (${current.ownerPlayerId}).`
          );
        }

        if (current.location === "UNASSIGNED") {
          const ev = moveCardInLedger(
            state.cardLocations,
            cardId,
            "PLAYER_HAND",
            player.id,
            {
              gameId: state.id,
              reason: "INITIAL_HAND_ASSIGNMENT",
              eventId: event.id,
              createdAt: event.createdAt,
            }
          );
          state.ownershipEvents.push(ev);
        }

        if (cardId === ACE_OF_SPADES) {
          for (const p of state.players) {
            p.hasAceOfSpades = p.id === player.id;
          }
          state.nextRoundStarterId = player.id;
        }
      }
      break;
    }

    case "ROUND_STARTED": {
      if (state.phase === "GAME_OVER") {
        throw new Error("Cannot start a round after the game has ended.");
      }
      if (state.currentRound && state.currentRound.status !== "COMPLETED") {
        throw new Error("Previous round is still in progress.");
      }

      const round = startRoundInState(
        state,
        payload.roundNumber,
        payload.starterId,
        payload.isFirstRound
      );
      state.currentRound = round;
      state.currentTurnPlayerId = payload.starterId;
      state.phase = "PLAYING_ROUND";
      break;
    }

    case "CARD_PLAYED": {
      const validation = validateCardPlay(
        state,
        payload.playerId,
        payload.cardId,
        Boolean(payload.isOverride)
      );
      if (!validation.valid) {
        throw new Error(validation.error ?? "Invalid card play.");
      }

      const round = state.currentRound!;
      const player = state.players.find((p) => p.id === payload.playerId)!;
      const card = getCard(payload.cardId);

      // Move card to ROUND_TABLE
      const moveEv = moveCardInLedger(
        state.cardLocations,
        payload.cardId,
        "ROUND_TABLE",
        player.id,
        {
          gameId: state.id,
          reason: `ROUND_${round.roundNumber}_PLAY`,
          eventId: event.id,
          createdAt: event.createdAt,
        }
      );
      state.ownershipEvents.push(moveEv);

      player.currentCardCount -= 1;

      if (round.plays.length === 0) {
        round.leadSuit = card.suit;
        state.playerStats[player.id].leadSuits[card.suit] =
          (state.playerStats[player.id].leadSuits[card.suit] ?? 0) + 1;
      }

      // Stats tracking
      const pStats = state.playerStats[player.id];
      pStats.cardsPlayed += 1;
      if (round.roundNumber <= 3 && card.numericValue >= 12) {
        pStats.highCardsPlayedEarly += 1;
      }

      round.plays.push({
        sequenceNo: event.sequenceNo,
        playerId: player.id,
        cardId: payload.cardId,
        legalFollowStatus: validation.legalFollowStatus,
        eventId: event.id,
        isOverride: payload.isOverride,
        overrideReason: payload.overrideReason,
      });

      // Suit exhaustion inference on off-suit play
      if (
        !round.isFirstRound &&
        validation.triggersThulla &&
        round.leadSuit &&
        !state.hasUncertainTransferCards[player.id]
      ) {
        state.inferredSuitVoid[player.id][round.leadSuit] = true;
        pStats.offSuitPlays += 1;
      } else if (
        round.isFirstRound &&
        round.plays.length > 1 &&
        card.suit !== (round.leadSuit ?? "spades")
      ) {
        if (!state.hasUncertainTransferCards[player.id]) {
          state.inferredSuitVoid[player.id]["spades"] = true;
        }
        pStats.offSuitPlays += 1;
      }

      if (validation.triggersThulla) {
        // Round stops immediately! Enter Thulla confirmation flow (OQ-04, AT-07, AT-08)
        const highestPlay = findHighestRequiredSuitPlay(
          round.plays,
          round.leadSuit!
        );
        const pileCardIds = getTableCardIds(state);

        round.status = "AWAITING_THULLA_CONFIRMATION";
        round.pendingThulla = {
          thullaPlayerId: player.id,
          thullaCardId: payload.cardId,
          suggestedRecipientId: highestPlay.playerId,
          highestRequiredCardId: highestPlay.cardId,
          pileCardIds,
        };
        state.currentTurnPlayerId = null;
        state.phase = "THULLA_CONFIRMATION";
      } else {
        // Check if all expected players in this round have played
        const playedCount = round.plays.length;
        if (playedCount >= round.expectedPlayerIds.length) {
          resolveNoThullaRoundCompletion(state, context);
        } else {
          // Advance turn to next expected active player
          const nextPlayerId = round.expectedPlayerIds[playedCount] ?? null;
          state.currentTurnPlayerId = nextPlayerId;
        }
      }
      break;
    }

    case "THULLA_CONFIRMED": {
      confirmThullaInState(state, payload, context);
      break;
    }

    case "TRANSFER_REQUESTED": {
      // Logged for audit; ownership does not change until TRANSFER_ACCEPTED
      break;
    }

    case "TRANSFER_ACCEPTED": {
      applyTransferAccepted(state, payload, context);
      break;
    }

    case "TRANSFER_REJECTED": {
      applyTransferRejected(state, payload, context);
      break;
    }

    case "MOVE_CORRECTED": {
      // Audit marker event; structural correction is performed via correctMoveInEventStream
      break;
    }

    case "MANUAL_OVERRIDE": {
      // Audit marker event for manual rule override
      break;
    }

    case "GAME_ENDED": {
      state.status = "COMPLETED";
      state.phase = "GAME_OVER";
      state.endedAt = event.createdAt;
      if (payload.bhabhiPlayerId) {
        state.bhabhiPlayerId = payload.bhabhiPlayerId;
      }
      if (payload.notes !== undefined) {
        state.notes = payload.notes;
      }
      state.currentTurnPlayerId = null;
      break;
    }

    case "ROUND_WASTED":
    case "PLAYER_BECAME_SAFE": {
      // Handled atomically during round/transfer resolution; kept for Appendix B compatibility
      break;
    }
  }

  state.events.push(event);
  state.lastSavedAt = event.createdAt;
  return state;
}

export function replayGameEvents(events: GameEvent[]): GameState {
  if (events.length === 0) {
    throw new Error("Cannot replay an empty event stream.");
  }
  let state: GameState | null = null;
  const sorted = [...events].sort((a, b) => a.sequenceNo - b.sequenceNo);
  for (const ev of sorted) {
    state = applyGameEvent(state, ev);
  }
  if (!state) {
    throw new Error("Replay produced null state.");
  }
  return state;
}

export function createStartedGame(input: {
  gameId: string;
  participants: GamePlayerSetup[];
  initialHandsByPlayer: Record<string, CardId[]>;
  rulesConfig: RuleConfig;
  gameMode?: GameMode;
  botConfig?: BotGameConfig;
  createdAt?: string;
}): GameState {
  const validation = validateGameSetup({
    participants: input.participants,
    initialHandsByPlayer: input.initialHandsByPlayer,
    rulesConfig: input.rulesConfig,
  });

  if (!validation.valid || !validation.aceOfSpadesOwnerId) {
    throw new Error(validation.errors.join(" "));
  }

  const now = input.createdAt ?? new Date().toISOString();
  const aceOwnerId = validation.aceOfSpadesOwnerId;

  const normalizedParticipants: GamePlayerSetup[] = input.participants.map(
    (p) => ({
      ...p,
      hasAceOfSpades: p.id === aceOwnerId,
    })
  );

  const events: GameEvent[] = [];
  let seq = 1;

  events.push(
    createEvent(
      input.gameId,
      seq++,
      {
        type: "GAME_CREATED",
        gameId: input.gameId,
        participants: normalizedParticipants,
        rulesConfig: input.rulesConfig,
        gameMode: input.gameMode,
        botConfig: input.botConfig,
      },
      now
    )
  );

  for (const p of normalizedParticipants) {
    const cards = [...(input.initialHandsByPlayer[p.id] ?? [])];
    if (p.id === aceOwnerId && !cards.includes(ACE_OF_SPADES)) {
      cards.push(ACE_OF_SPADES);
    }
    if (cards.length > 0) {
      events.push(
        createEvent(
          input.gameId,
          seq++,
          {
            type: "INITIAL_HAND_ENTERED",
            playerId: p.id,
            cardIds: cards,
          },
          now
        )
      );
    }
  }

  // Start Round 1 with Ace of Spades holder
  events.push(
    createEvent(
      input.gameId,
      seq++,
      {
        type: "ROUND_STARTED",
        roundNumber: 1,
        starterId: aceOwnerId,
        isFirstRound: true,
      },
      now
    )
  );

  return replayGameEvents(events);
}

export function dispatchGameAction(
  state: GameState,
  payload: GameEventPayload,
  createdAt = new Date().toISOString()
): GameState {
  const nextSeq =
    state.events.length > 0
      ? Math.max(...state.events.map((e) => e.sequenceNo)) + 1
      : 1;
  const event = createEvent(state.id, nextSeq, payload, createdAt);
  const nextState = applyGameEvent(state, event);
  nextState.recommendations = state.recommendations;
  nextState.notes = state.notes;
  return nextState;
}

/**
 * Undoes the last mutable gameplay event (cannot undo initial GAME_CREATED / INITIAL_HAND_ENTERED / Round 1 start).
 */
export function undoLastGameAction(state: GameState): GameState {
  const minImmutablePrefix = state.events.findIndex(
    (e) => e.type === "ROUND_STARTED"
  );
  const minLength = minImmutablePrefix === -1 ? 1 : minImmutablePrefix + 1;

  if (state.events.length <= minLength) {
    throw new Error("Nothing left to undo in this game.");
  }

  const trimmedEvents = state.events.slice(0, -1);
  const replayed = replayGameEvents(trimmedEvents);
  replayed.recommendations = state.recommendations;
  replayed.notes = state.notes;
  return replayed;
}

/**
 * Edits a previously recorded CARD_PLAYED event and replays the event stream.
 */
export function correctMoveInGame(
  state: GameState,
  params: {
    targetEventId: string;
    correctedPlayerId?: string;
    correctedCardId?: CardId;
    reason: string;
  }
): GameState {
  const idx = state.events.findIndex((e) => e.id === params.targetEventId);
  if (idx === -1) {
    throw new Error("Target move event not found.");
  }

  const target = state.events[idx];
  if (target.payload.type !== "CARD_PLAYED") {
    throw new Error("Only CARD_PLAYED events can be corrected with this action.");
  }

  const updatedEvents = state.events.map((ev, i) => {
    if (i !== idx) return ev;
    if (ev.payload.type !== "CARD_PLAYED") return ev;
    return {
      ...ev,
      payload: {
        ...ev.payload,
        playerId: params.correctedPlayerId ?? ev.payload.playerId,
        cardId: params.correctedCardId ?? ev.payload.cardId,
        overrideReason: params.reason,
      },
    };
  });

  // Also append an audited MOVE_CORRECTED event at the end
  const nextSeq =
    updatedEvents.length > 0
      ? Math.max(...updatedEvents.map((e) => e.sequenceNo)) + 1
      : 1;
  const auditEvent = createEvent(state.id, nextSeq, {
    type: "MOVE_CORRECTED",
    targetEventId: params.targetEventId,
    correctedPlayerId: params.correctedPlayerId,
    correctedCardId: params.correctedCardId,
    reason: params.reason,
  });

  const replayed = replayGameEvents([...updatedEvents, auditEvent]);
  replayed.recommendations = state.recommendations;
  replayed.notes = state.notes;
  return replayed;
}

export function getActiveRoundTurnOrderPlayers(state: GameState): GamePlayer[] {
  if (!state.currentRound) return [];
  return getRoundTurnOrder(
    state.players,
    state.currentRound.starterPlayerId,
    state.rulesConfig.turnDirection
  );
}
