"use client";

import { CardId } from "@/types/game";
import { getCard } from "@/features/game/deck";

interface PlayingCardProps {
  cardId: CardId;
  selected?: boolean;
  disabled?: boolean;
  highlighted?: boolean;
  dimmed?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
  badge?: string;
  onClick?: () => void;
}

export function PlayingCard({
  cardId,
  selected = false,
  disabled = false,
  highlighted = false,
  dimmed = false,
  size = "sm",
  badge,
  onClick,
}: PlayingCardProps) {
  const card = getCard(cardId);
  const isRed = card.color === "red";

  const sizeClasses =
    size === "xs"
      ? "h-11 min-w-[34px] px-1 text-[11px] rounded-lg"
      : size === "sm"
        ? "h-14 min-w-[44px] px-1.5 text-xs rounded-xl"
        : size === "lg"
          ? "h-24 min-w-[68px] px-2 text-base rounded-2xl"
          : "h-18 min-w-[54px] px-2 text-sm rounded-xl";

  const stateClasses = selected
    ? "bg-gradient-to-b from-amber-200 to-amber-300 border-amber-500 ring-2 ring-amber-400 text-slate-950 shadow-[0_3px_0_#b45309,0_8px_16px_rgba(0,0,0,0.4)] -translate-y-1"
    : highlighted
      ? "bg-gradient-to-b from-[#fffdf7] to-emerald-50 border-emerald-400 ring-2 ring-emerald-400/80 shadow-[0_3px_0_#10b981,0_8px_14px_rgba(0,0,0,0.35)]"
      : disabled
        ? "bg-slate-800/55 border-slate-700/60 opacity-30 cursor-not-allowed"
        : dimmed
          ? "bg-slate-200/85 border-slate-400 opacity-75 hover:opacity-100"
          : "bg-gradient-to-b from-[#fffdf8] to-[#f1f5f9] border-slate-300 hover:border-amber-400 hover:-translate-y-0.5 active:translate-y-0.5 shadow-[0_3px_0_#cbd5e1,0_6px_12px_rgba(0,0,0,0.3)]";

  const textColor = disabled
    ? "text-slate-400"
    : isRed
      ? "text-rose-600"
      : "text-slate-900";

  const Component = onClick ? "button" : "div";

  return (
    <Component
      type={onClick ? "button" : undefined}
      disabled={onClick ? disabled : undefined}
      onClick={onClick}
      aria-label={`${card.rank} of ${card.suit}${selected ? " (selected)" : ""}`}
      className={`relative inline-flex flex-col items-center justify-between border font-extrabold leading-none select-none transition-all duration-150 ${sizeClasses} ${stateClasses} ${textColor}`}
    >
      {/* Top-left corner index */}
      <span className="self-start pt-0.5 pl-0.5 tracking-tighter">
        {card.rank}
      </span>

      {/* Center suit emblem */}
      <span
        className={`leading-none ${
          size === "xs"
            ? "text-sm"
            : size === "sm"
              ? "text-lg"
              : size === "lg"
                ? "text-3xl"
                : "text-2xl"
        }`}
      >
        {card.suitSymbol}
      </span>

      {/* Bottom-right inverted corner index (hidden on xs for clarity) */}
      {size !== "xs" ? (
        <span className="self-end pb-0.5 pr-0.5 rotate-180 tracking-tighter opacity-85">
          {card.rank}
        </span>
      ) : (
        <span className="h-0.5" />
      )}

      {badge && (
        <span className="absolute -top-2 -right-1.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 px-1.5 py-0.5 text-[9px] font-black tracking-wide text-slate-950 shadow ring-1 ring-amber-600/40">
          {badge}
        </span>
      )}
    </Component>
  );
}

/**
 * Miniature card-back fan icon indicating remaining hidden cards in an opponent's hand.
 */
export function MiniCardBackFan({ count }: { count: number }) {
  const visibleBacks = Math.min(4, Math.max(0, count));
  if (visibleBacks === 0) return null;

  return (
    <div className="inline-flex items-center" aria-hidden="true">
      {Array.from({ length: visibleBacks }).map((_, idx) => (
        <span
          key={idx}
          style={{
            marginLeft: idx === 0 ? 0 : -6,
            transform: `rotate(${(idx - (visibleBacks - 1) / 2) * 7}deg)`,
          }}
          className="inline-block h-4 w-3 rounded-[3px] border border-amber-200/70 card-back-pattern shadow-sm"
        />
      ))}
    </div>
  );
}
