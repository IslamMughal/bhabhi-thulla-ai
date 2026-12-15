export type Suit = "spades" | "hearts" | "diamonds" | "clubs";

export type Rank =
  | "A"
  | "K"
  | "Q"
  | "J"
  | "10"
  | "9"
  | "8"
  | "7"
  | "6"
  | "5"
  | "4"
  | "3"
  | "2";

export type CardId = `${Rank}${SuitCode}`;
export type SuitCode = "S" | "H" | "D" | "C";

export interface CardDefinition {
  id: CardId;
  suit: Suit;
  suitCode: SuitCode;
  suitSymbol: "♠" | "♥" | "♦" | "♣";
  rank: Rank;
  /** 1 = Ace (highest), 13 = 2 (lowest) per Section 4 */
  rankStrength: number;
  /** Numeric comparison weight where 14 = Ace, 2 = 2 */
  numericValue: number;
  color: "black" | "red";
}

export type CardLocation =
  | "PLAYER_HAND"
  | "ROUND_TABLE"
  | "WASTE_PILE"
  | "UNASSIGNED";

export interface CardOwnershipState {
  location: CardLocation;
  ownerPlayerId: string | null;
}

export type PlayerStatus = "ACTIVE" | "SAFE" | "BHABHI";

export type TurnDirection = "RIGHT_TO_LEFT" | "LEFT_TO_RIGHT";

export type FallbackStarterRule =
  | "NEXT_ACTIVE_AFTER_DESIGNATED"
  | "NEXT_ACTIVE_AFTER_ROUND_STARTER";

export type TransferTimingRule = "ANY_PRE_ROUND" | "AFTER_PILE_PICKUP_ONLY";

export interface RuleConfig {
  rulesVersion: string;
  turnDirection: TurnDirection;
  fallbackStarterRule: FallbackStarterRule;
  transferTiming: TransferTimingRule;
  maxTransfersPerPreRound: number;
  firstRoundGraceRule: boolean;
  endOnSingleActiveAfterTransfer: boolean;
}

export const DEFAULT_RULE_CONFIG: RuleConfig = {
  rulesVersion: "1.2",
  turnDirection: "RIGHT_TO_LEFT",
  fallbackStarterRule: "NEXT_ACTIVE_AFTER_DESIGNATED",
  transferTiming: "ANY_PRE_ROUND",
  maxTransfersPerPreRound: 1,
  firstRoundGraceRule: true,
  endOnSingleActiveAfterTransfer: true,
};

export interface FriendProfile {
  id: string;
  name: string;
  avatar: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type BotDifficulty = "CASUAL" | "SMART";
export type GameMode = "PHYSICAL_TRACKER" | "BOT_SOLO";

export interface BotGameConfig {
  difficulty: BotDifficulty;
  delayMs: number;
}

export interface GamePlayerSetup {
  id: string;
  friendId: string | null;
  isUser: boolean;
  isBot?: boolean;
  botDifficulty?: BotDifficulty;
  displayName: string;
  avatar: string;
  seatIndex: number;
  initialCardCount: number;
  hasAceOfSpades: boolean;
}

export interface GamePlayer {
  id: string;
  friendId: string | null;
  isUser: boolean;
  isBot?: boolean;
  botDifficulty?: BotDifficulty;
  displayNameSnapshot: string;
  avatarSnapshot: string;
  seatIndex: number;
  initialCardCount: number;
  currentCardCount: number;
  status: PlayerStatus;
  safeOrder: number | null;
  hasAceOfSpades: boolean;
}

export type LegalFollowStatus =
  | "VALID"
  | "THULLA"
  | "FIRST_ROUND_NO_SPADE"
  | "UNCERTAIN_UNKNOWN_HAND"
  | "OVERRIDE";

export interface RoundPlay {
  sequenceNo: number;
  playerId: string;
  cardId: CardId;
  legalFollowStatus: LegalFollowStatus;
  eventId: string;
  isOverride?: boolean;
  overrideReason?: string;
}

export interface PendingThulla {
  thullaPlayerId: string;
  thullaCardId: CardId;
  suggestedRecipientId: string;
  highestRequiredCardId: CardId;
  pileCardIds: CardId[];
}

export interface RoundState {
  roundNumber: number;
  isFirstRound: boolean;
  starterPlayerId: string;
  leadSuit: Suit | null;
  plays: RoundPlay[];
  expectedPlayerIds: string[];
  pendingThulla: PendingThulla | null;
  status: "AWAITING_PLAY" | "AWAITING_THULLA_CONFIRMATION" | "COMPLETED";
  outcome: "WASTE" | "THULLA" | null;
  recipientPlayerId: string | null;
  nextStarterPlayerId: string | null;
}

export interface CardOwnershipEvent {
  id: string;
  gameId: string;
  cardId: CardId;
  fromLocation: CardLocation;
  fromOwnerId: string | null;
  toLocation: CardLocation;
  toOwnerId: string | null;
  reason: string;
  eventId: string;
  createdAt: string;
}

export interface TransferRecord {
  id: string;
  roundNumberAfter: number;
  requesterId: string;
  giverId: string;
  status: "ACCEPTED" | "REJECTED";
  transferredKnownCardIds: CardId[];
  transferredTotalCount: number;
  requesterBeforeCount: number;
  requesterAfterCount: number;
  giverBeforeCount: number;
  giverAfterCount: number;
  createdAt: string;
}

export interface PlayerGameStats {
  thullaGiven: number;
  thullaReceived: number;
  roundsStarted: number;
  cardsPlayed: number;
  transfersRequested: number;
  transfersAccepted: number;
  transfersRejected: number;
  offSuitPlays: number;
  highCardsPlayedEarly: number;
  leadSuits: Partial<Record<Suit, number>>;
}

export interface RecommendationCandidate {
  cardId: CardId;
  score: number;
  trickWinOrHoldRisk: number;
  thullaTriggerRisk: number;
  reasons: string[];
}

export interface RecommendationRecord {
  id: string;
  gameId: string;
  roundNumber: number;
  suggestedCardId: CardId;
  alternatives: RecommendationCandidate[];
  rationale: string;
  confidence: "LOW" | "MEDIUM" | "HIGH";
  assumptions: string[];
  knownFacts: string[];
  actualPlayedCardId: CardId | null;
  createdAt: string;
}

export type GameEventType =
  | "GAME_CREATED"
  | "INITIAL_HAND_ENTERED"
  | "ROUND_STARTED"
  | "CARD_PLAYED"
  | "THULLA_CONFIRMED"
  | "ROUND_WASTED"
  | "PLAYER_BECAME_SAFE"
  | "TRANSFER_REQUESTED"
  | "TRANSFER_ACCEPTED"
  | "TRANSFER_REJECTED"
  | "MOVE_CORRECTED"
  | "MANUAL_OVERRIDE"
  | "GAME_ENDED";

export type GameEventPayload =
  | {
      type: "GAME_CREATED";
      gameId: string;
      participants: GamePlayerSetup[];
      rulesConfig: RuleConfig;
      gameMode?: GameMode;
      botConfig?: BotGameConfig;
    }
  | {
      type: "INITIAL_HAND_ENTERED";
      playerId: string;
      cardIds: CardId[];
    }
  | {
      type: "ROUND_STARTED";
      roundNumber: number;
      starterId: string;
      isFirstRound: boolean;
    }
  | {
      type: "CARD_PLAYED";
      roundNumber: number;
      playerId: string;
      cardId: CardId;
      isOverride?: boolean;
      overrideReason?: string;
    }
  | {
      type: "THULLA_CONFIRMED";
      roundNumber: number;
      thullaPlayerId: string;
      recipientId: string;
      thullaCardId: CardId;
      tableCardIds: CardId[];
      correctedFromRecipientId?: string;
    }
  | {
      type: "ROUND_WASTED";
      roundNumber: number;
      cardIds: CardId[];
      winnerPlayerId: string;
    }
  | {
      type: "PLAYER_BECAME_SAFE";
      playerId: string;
      reason: "EMPTY_HAND_ROUND_END" | "VOLUNTARY_TRANSFER";
    }
  | {
      type: "TRANSFER_REQUESTED";
      requesterId: string;
      giverId: string;
    }
  | {
      type: "TRANSFER_ACCEPTED";
      requesterId: string;
      giverId: string;
      revealedCardIds?: CardId[];
    }
  | {
      type: "TRANSFER_REJECTED";
      requesterId: string;
      giverId: string;
    }
  | {
      type: "MOVE_CORRECTED";
      targetEventId: string;
      correctedPlayerId?: string;
      correctedCardId?: CardId;
      reason: string;
    }
  | {
      type: "MANUAL_OVERRIDE";
      description: string;
      reason: string;
    }
  | {
      type: "GAME_ENDED";
      bhabhiPlayerId: string | null;
      notes?: string;
    };

export interface GameEvent {
  id: string;
  gameId: string;
  sequenceNo: number;
  type: GameEventType;
  payload: GameEventPayload;
  createdAt: string;
}

export interface GameState {
  id: string;
  gameMode?: GameMode;
  botConfig?: BotGameConfig;
  status: "SETUP" | "IN_PROGRESS" | "COMPLETED";
  phase: "PRE_ROUND" | "PLAYING_ROUND" | "THULLA_CONFIRMATION" | "GAME_OVER";
  startedAt: string;
  endedAt: string | null;
  rulesConfig: RuleConfig;
  notes: string;
  players: GamePlayer[];
  cardLocations: Record<CardId, CardOwnershipState>;
  wastePile: CardId[];
  currentRound: RoundState | null;
  roundHistory: RoundState[];
  currentTurnPlayerId: string | null;
  nextRoundStarterId: string | null;
  lastRoundHadPilePickup: boolean;
  transfersThisPreRound: number;
  transferHistory: TransferRecord[];
  bhabhiPlayerId: string | null;
  safeOrderIds: string[];
  /** Tracks inferred suit voids per player (cleared if they later pick up cards) */
  inferredSuitVoid: Record<string, Partial<Record<Suit, boolean>>>;
  /** True if player received unknown cards via transfer, making prior void inferences uncertain */
  hasUncertainTransferCards: Record<string, boolean>;
  playerStats: Record<string, PlayerGameStats>;
  events: GameEvent[];
  ownershipEvents: CardOwnershipEvent[];
  recommendations: RecommendationRecord[];
  lastSavedAt: string;
}

export interface AppSettings {
  id: "default";
  defaultRulesConfig: RuleConfig;
  showStrategyHints: boolean;
  lastSyncedAt: string | null;
  userDisplayName: string;
  cloudSyncKey?: string;
  pendingSync?: boolean;
  lastSyncError?: string | null;
}

export interface SyncConflict {
  entityType: "game";
  id: string;
  reason: string;
  localLastSavedAt: string;
  cloudLastSavedAt: string;
  localEventCount: number;
  cloudEventCount: number;
}
