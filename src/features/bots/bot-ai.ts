import {
  BotDifficulty,
  CardId,
  GamePlayerSetup,
  GameState,
  RuleConfig,
  Suit,
} from "@/types/game";
import {
  ACE_OF_SPADES,
  CANONICAL_DECK,
  compareRequiredSuitStrength,
  getCard,
} from "@/features/game/deck";
import { createStartedGame } from "@/features/game/game-engine";
import { findHighestRequiredSuitPlay } from "@/features/game/round-resolution";
import { getLegalMovesForPlayer } from "@/features/strategy/unseen-cards";
import { getPlayerKnownCards } from "@/features/game/card-ledger";

export const BOT_ROSTER: Array<{ name: string; avatar: string }> = [
  { name: "Zara Bot", avatar: "Z" },
  { name: "Raza Bot", avatar: "R" },
  { name: "Hina Bot", avatar: "H" },
  { name: "Saad Bot", avatar: "S" },
  { name: "Mina Bot", avatar: "M" },
  { name: "Tariq Bot", avatar: "T" },
  { name: "Noor Bot", avatar: "N" },
];

export function shuffleDeckFisherYates(
  cards: CardId[],
  rng: () => number = Math.random
): CardId[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createShuffledBotGame(params: {
  gameId: string;
  playerCount: number;
  userDisplayName: string;
  difficulty: BotDifficulty;
  delayMs: number;
  rulesConfig: RuleConfig;
  rng?: () => number;
}): GameState {
  const count = Math.max(3, Math.min(8, params.playerCount));
  const shuffled = shuffleDeckFisherYates(
    CANONICAL_DECK.map((c) => c.id),
    params.rng
  );

  const baseCards = Math.floor(52 / count);
  const remainder = 52 % count;

  const initialHandsByPlayer: Record<string, CardId[]> = {};
  const participants: GamePlayerSetup[] = [];

  let cursor = 0;
  for (let i = 0; i < count; i++) {
    const isUser = i === 0;
    const cardCount = baseCards + (i < remainder ? 1 : 0);
    const hand = shuffled.slice(cursor, cursor + cardCount);
    cursor += cardCount;

    const id = isUser ? "p1" : `bot-${i}`;
    const botMeta = BOT_ROSTER[(i - 1) % BOT_ROSTER.length];
    const displayName = isUser
      ? params.userDisplayName.trim() || "You"
      : botMeta.name;
    const avatar = isUser
      ? (displayName[0] || "Y").toUpperCase()
      : botMeta.avatar;

    initialHandsByPlayer[id] = hand;
    participants.push({
      id,
      friendId: null,
      isUser,
      isBot: !isUser,
      botDifficulty: isUser ? undefined : params.difficulty,
      displayName,
      avatar,
      seatIndex: i,
      initialCardCount: cardCount,
      hasAceOfSpades: hand.includes(ACE_OF_SPADES),
    });
  }

  return createStartedGame({
    gameId: params.gameId,
    participants,
    initialHandsByPlayer,
    rulesConfig: params.rulesConfig,
    gameMode: "BOT_SOLO",
    botConfig: {
      difficulty: params.difficulty,
      delayMs: params.delayMs,
    },
  });
}

export function chooseBotCard(
  state: GameState,
  botPlayerId: string,
  difficulty: BotDifficulty = state.botConfig?.difficulty ?? "SMART",
  rng: () => number = Math.random
): CardId {
  const legal = getLegalMovesForPlayer(state, botPlayerId);
  if (legal.length === 0) {
    throw new Error(`Bot ${botPlayerId} has no legal cards to play.`);
  }
  if (legal.length === 1) return legal[0];

  const round = state.currentRound;
  if (!round) {
    return legal[0];
  }

  // Round 1 lead must play Ace of Spades if holding it
  if (round.isFirstRound && round.plays.length === 0 && legal.includes(ACE_OF_SPADES)) {
    return ACE_OF_SPADES;
  }

  if (difficulty === "CASUAL") {
    return legal[Math.floor(rng() * legal.length)];
  }

  // SMART Bot Logic
  // 1. Round 1 Grace: no Thulla possible, dump highest Spade (or highest off-suit if void)
  if (round.isFirstRound) {
    return [...legal].sort(
      (a, b) => getCard(b).numericValue - getCard(a).numericValue
    )[0];
  }

  // 2. Leading a normal round
  if (round.plays.length === 0) {
    const activeOpponents = state.players.filter(
      (p) => p.status === "ACTIVE" && p.id !== botPlayerId
    );
    const suitCounts: Partial<Record<Suit, number>> = {};
    for (const c of legal) {
      const s = getCard(c).suit;
      suitCounts[s] = (suitCounts[s] ?? 0) + 1;
    }

    const scored = legal.map((cardId) => {
      const card = getCard(cardId);
      let score = 50;

      // Prefer leading low/mid cards so we don't catch a Thulla pile
      score += (14 - card.numericValue) * 2.5;

      // Penalize suits where an opponent is already inferred void
      const voidOpponents = activeOpponents.filter(
        (opp) => state.inferredSuitVoid[opp.id]?.[card.suit]
      ).length;
      score -= voidOpponents * 22;

      // Slight bonus for leading a singleton low card to void a suit
      if ((suitCounts[card.suit] ?? 0) === 1 && card.numericValue <= 9) {
        score += 6;
      }

      return { cardId, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored[0].cardId;
  }

  // 3. Following in a normal round
  const leadSuit: Suit = round.leadSuit!;
  const matchingSuit = legal.filter((c) => getCard(c).suit === leadSuit);

  if (matchingSuit.length > 0) {
    const currentHighest = findHighestRequiredSuitPlay(round.plays, leadSuit);
    const duckingCards = matchingSuit.filter(
      (c) => compareRequiredSuitStrength(c, currentHighest.cardId) < 0
    );

    // Safe duck: shed the highest card that still stays below currentHighest
    if (duckingCards.length > 0) {
      return [...duckingCards].sort(
        (a, b) => getCard(b).numericValue - getCard(a).numericValue
      )[0];
    }

    // Forced to overtake: if last to act in round, shed highest (safe win -> waste!)
    const isLastToAct =
      round.plays.length >= round.expectedPlayerIds.length - 1;
    if (isLastToAct) {
      return [...matchingSuit].sort(
        (a, b) => getCard(b).numericValue - getCard(a).numericValue
      )[0];
    }

    // Otherwise play lowest overtaking card
    return [...matchingSuit].sort(
      (a, b) => getCard(a).numericValue - getCard(b).numericValue
    )[0];
  }

  // 4. Void in leadSuit -> giving a Thulla! Dump highest/most dangerous off-suit card
  return [...legal].sort(
    (a, b) => getCard(b).numericValue - getCard(a).numericValue
  )[0];
}

export function decideBotTransferResponse(
  state: GameState,
  botGiverId: string,
  rng: () => number = Math.random
): boolean {
  const hand = getPlayerKnownCards(state, botGiverId);
  if (hand.length === 0) return false;
  const hasHighCard = hand.some((c) => getCard(c).numericValue >= 12);
  const prob = hasHighCard ? 0.85 : 0.65;
  return rng() < prob;
}
