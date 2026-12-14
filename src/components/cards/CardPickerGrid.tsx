"use client";

import { CardId, Suit } from "@/types/game";
import { RANKS, SUITS } from "@/features/game/deck";
import { PlayingCard } from "./PlayingCard";

interface CardPickerGridProps {
  selectedCards?: Set<CardId>;
  disabledCards?: Set<CardId>;
  highlightedCards?: Set<CardId>;
  requiredSuit?: Suit | null;
  onToggleCard: (cardId: CardId) => void;
  compact?: boolean;
}

/**
 * Compact 4-row 52-card picker grouped by suit (Spades, Hearts, Diamonds, Clubs).
 * Uses clear suit symbols and red/black styling (Section 7.3 & 18).
 */
export function CardPickerGrid({
  selectedCards = new Set(),
  disabledCards = new Set(),
  highlightedCards = new Set(),
  requiredSuit = null,
  onToggleCard,
  compact = false,
}: CardPickerGridProps) {
  return (
    <div className="space-y-2.5">
      {SUITS.map((suitMeta) => {
        const isRequiredSuit = requiredSuit === suitMeta.suit;
        return (
          <div
            key={suitMeta.suit}
            className={`rounded-xl border p-2 transition-colors ${
              isRequiredSuit
                ? "border-amber-400/70 bg-amber-950/25"
                : "border-emerald-800/60 bg-[#082419]/70"
            }`}
          >
            <div className="mb-1.5 flex items-center justify-between px-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <span
                  className={
                    suitMeta.color === "red"
                      ? "text-rose-400 text-base leading-none"
                      : "text-slate-100 text-base leading-none"
                  }
                >
                  {suitMeta.symbol}
                </span>
                <span className="text-emerald-100">{suitMeta.label}</span>
              </div>
              {isRequiredSuit && (
                <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Required Suit
                </span>
              )}
            </div>
            <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-13">
              {RANKS.map((r) => {
                const cardId = `${r.rank}${suitMeta.code}` as CardId;
                return (
                  <PlayingCard
                    key={cardId}
                    cardId={cardId}
                    size={compact ? "xs" : "sm"}
                    selected={selectedCards.has(cardId)}
                    disabled={disabledCards.has(cardId)}
                    highlighted={highlightedCards.has(cardId)}
                    onClick={() => onToggleCard(cardId)}
                  />
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
