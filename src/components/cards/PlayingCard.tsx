"use client";

import { CardId } from "@/types/game";
import { getCard } from "@/features/game/deck";

interface PlayingCardProps {
  cardId: CardId;
  selected?: boolean;
  disabled?: boolean;
  highlighted?: boolean;
  dimmed?: boolean;
  size?: "xs" | "sm" | "md";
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
      ? "h-10 min-w-[34px] px-1 text-xs rounded-md"
      : size === "sm"
        ? "h-12 min-w-[40px] px-1.5 text-sm rounded-lg"
        : "h-16 min-w-[50px] px-2 text-base rounded-xl";

  const stateClasses = selected
    ? "bg-amber-300 border-amber-500 ring-2 ring-amber-400 text-slate-950 shadow-md -translate-y-0.5"
    : highlighted
      ? "bg-emerald-50 border-emerald-400 ring-2 ring-emerald-400 shadow-md"
      : disabled
        ? "bg-slate-800/60 border-slate-700/70 opacity-35 cursor-not-allowed"
        : dimmed
          ? "bg-slate-200/85 border-slate-400 opacity-75 hover:opacity-100"
          : "bg-slate-50 border-slate-300 hover:border-amber-400 active:scale-95 shadow-sm";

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
      className={`relative inline-flex flex-col items-center justify-center border font-bold leading-none select-none transition-all ${sizeClasses} ${stateClasses} ${textColor}`}
    >
      <span>{card.rank}</span>
      <span className={size === "xs" ? "text-[11px]" : "text-sm"}>
        {card.suitSymbol}
      </span>
      {badge && (
        <span className="absolute -top-1.5 -right-1.5 rounded-full bg-amber-500 px-1 py-0.5 text-[9px] font-extrabold text-slate-950 shadow">
          {badge}
        </span>
      )}
    </Component>
  );
}
