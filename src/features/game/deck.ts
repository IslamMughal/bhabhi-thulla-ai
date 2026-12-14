import { CardDefinition, CardId, Rank, Suit, SuitCode } from "@/types/game";

export const SUITS: Array<{
  suit: Suit;
  code: SuitCode;
  symbol: "♠" | "♥" | "♦" | "♣";
  label: string;
  color: "black" | "red";
}> = [
  { suit: "spades", code: "S", symbol: "♠", label: "Spades", color: "black" },
  { suit: "hearts", code: "H", symbol: "♥", label: "Hearts", color: "red" },
  { suit: "diamonds", code: "D", symbol: "♦", label: "Diamonds", color: "red" },
  { suit: "clubs", code: "C", symbol: "♣", label: "Clubs", color: "black" },
];

export const RANKS: Array<{
  rank: Rank;
  strength: number;
  numericValue: number;
}> = [
  { rank: "A", strength: 1, numericValue: 14 },
  { rank: "K", strength: 2, numericValue: 13 },
  { rank: "Q", strength: 3, numericValue: 12 },
  { rank: "J", strength: 4, numericValue: 11 },
  { rank: "10", strength: 5, numericValue: 10 },
  { rank: "9", strength: 6, numericValue: 9 },
  { rank: "8", strength: 7, numericValue: 8 },
  { rank: "7", strength: 8, numericValue: 7 },
  { rank: "6", strength: 9, numericValue: 6 },
  { rank: "5", strength: 10, numericValue: 5 },
  { rank: "4", strength: 11, numericValue: 4 },
  { rank: "3", strength: 12, numericValue: 3 },
  { rank: "2", strength: 13, numericValue: 2 },
];

export const ACE_OF_SPADES: CardId = "AS";

export const CANONICAL_DECK: CardDefinition[] = SUITS.flatMap((s) =>
  RANKS.map((r) => ({
    id: `${r.rank}${s.code}` as CardId,
    suit: s.suit,
    suitCode: s.code,
    suitSymbol: s.symbol,
    rank: r.rank,
    rankStrength: r.strength,
    numericValue: r.numericValue,
    color: s.color,
  }))
);

export const CARD_MAP: Record<CardId, CardDefinition> = Object.fromEntries(
  CANONICAL_DECK.map((c) => [c.id, c])
) as Record<CardId, CardDefinition>;

export function getCard(cardId: CardId): CardDefinition {
  const card = CARD_MAP[cardId];
  if (!card) {
    throw new Error(`Unknown card ID: ${cardId}`);
  }
  return card;
}

export function isValidCardId(value: string): value is CardId {
  return value in CARD_MAP;
}

export function formatCardLabel(cardId: CardId): string {
  const c = getCard(cardId);
  return `${c.rank}${c.suitSymbol}`;
}

export function getSuitMeta(suit: Suit) {
  const found = SUITS.find((s) => s.suit === suit);
  if (!found) throw new Error(`Unknown suit: ${suit}`);
  return found;
}

/**
 * Compare two cards within the required suit.
 * Returns > 0 if cardA is stronger than cardB, < 0 if weaker, 0 if equal.
 */
export function compareRequiredSuitStrength(
  cardA: CardId,
  cardB: CardId
): number {
  const a = getCard(cardA);
  const b = getCard(cardB);
  return a.numericValue - b.numericValue;
}

export function sortCardsBySuitAndRank(cardIds: CardId[]): CardId[] {
  const suitOrder: Record<Suit, number> = {
    spades: 0,
    hearts: 1,
    diamonds: 2,
    clubs: 3,
  };
  return [...cardIds].sort((a, b) => {
    const ca = getCard(a);
    const cb = getCard(b);
    if (ca.suit !== cb.suit) {
      return suitOrder[ca.suit] - suitOrder[cb.suit];
    }
    return ca.rankStrength - cb.rankStrength;
  });
}
