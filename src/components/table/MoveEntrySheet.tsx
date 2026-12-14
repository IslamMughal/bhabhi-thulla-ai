"use client";

import { useState } from "react";
import { CardId, GamePlayer, GameState } from "@/types/game";
import { CANONICAL_DECK, getSuitMeta, sortCardsBySuitAndRank } from "@/features/game/deck";
import { getSelectableCardsForPlayer } from "@/features/game/card-ledger";
import { validateCardPlay } from "@/features/game/round-resolution";
import { CardPickerGrid } from "@/components/cards/CardPickerGrid";
import { PlayingCard } from "@/components/cards/PlayingCard";
import { AlertTriangle, ShieldAlert, X } from "lucide-react";

interface MoveEntrySheetProps {
  state: GameState;
  player: GamePlayer;
  onRecordPlay: (
    playerId: string,
    cardId: CardId,
    isOverride?: boolean,
    overrideReason?: string
  ) => void;
  onClose: () => void;
}

export function MoveEntrySheet({
  state,
  player,
  onRecordPlay,
  onClose,
}: MoveEntrySheetProps) {
  const [overrideMode, setOverrideMode] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { knownCards, unassignedCards, isHandFullyKnown } =
    getSelectableCardsForPlayer(state, player.id);

  const sortedKnown = sortCardsBySuitAndRank(knownCards);
  const selectableSet = new Set<CardId>([...knownCards, ...unassignedCards]);
  const disabledSet = new Set<CardId>(
    CANONICAL_DECK.map((c) => c.id).filter((id) => !selectableSet.has(id))
  );
  const highlightedSet = new Set<CardId>(knownCards);

  const requiredSuit = state.currentRound?.leadSuit ?? null;
  const requiredSuitMeta = requiredSuit ? getSuitMeta(requiredSuit) : null;

  const handleSelectCard = (cardId: CardId) => {
    setError(null);
    const check = validateCardPlay(state, player.id, cardId, overrideMode);
    if (!check.valid) {
      setError(check.error ?? "Cannot record that card.");
      return;
    }
    onRecordPlay(
      player.id,
      cardId,
      overrideMode,
      overrideMode ? overrideReason.trim() || "Manual rule override" : undefined
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-3">
      <div className="w-full max-w-xl rounded-t-3xl sm:rounded-2xl border border-emerald-600/50 bg-[#0b2e1f] p-4 shadow-2xl space-y-3 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-white">
              Record {player.displayNameSnapshot}&apos;s Card
            </h2>
            <p className="text-xs text-emerald-200/80">
              {player.currentCardCount} card(s) left
              {requiredSuitMeta && (
                <>
                  {" "}
                  • Required:{" "}
                  <span className="font-bold text-amber-300">
                    {requiredSuitMeta.symbol} {requiredSuitMeta.label}
                  </span>
                </>
              )}
              {state.currentRound?.isFirstRound && " • Round 1 Grace (No Thulla)"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-emerald-200 hover:bg-emerald-900/60"
            aria-label="Close card picker"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-400/50 bg-rose-500/15 px-3 py-2.5 text-xs text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {sortedKnown.length > 0 && (
          <div className="rounded-xl border border-emerald-700/70 bg-[#071f15]/80 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                {player.isUser
                  ? "Your Hand (Known)"
                  : `Known Cards Held by ${player.displayNameSnapshot}`}
              </span>
              <span className="text-[11px] text-emerald-200/70">
                {sortedKnown.length} / {player.currentCardCount}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {sortedKnown.map((cardId) => (
                <PlayingCard
                  key={cardId}
                  cardId={cardId}
                  size="sm"
                  highlighted
                  onClick={() => handleSelectCard(cardId)}
                />
              ))}
            </div>
          </div>
        )}

        {!isHandFullyKnown && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] text-emerald-200/75 px-1">
              <span>All Available Unseen Cards (Waste &amp; other hands blocked)</span>
              <span>{unassignedCards.length} unseen</span>
            </div>
            <CardPickerGrid
              disabledCards={disabledSet}
              highlightedCards={highlightedSet}
              requiredSuit={requiredSuit}
              onToggleCard={handleSelectCard}
              compact
            />
          </div>
        )}

        <div className="rounded-xl border border-emerald-800/70 bg-[#071f15]/70 p-2.5">
          <label className="flex items-center justify-between gap-2 text-xs text-emerald-100 cursor-pointer">
            <span className="flex items-center gap-1.5 font-medium">
              <ShieldAlert className="h-4 w-4 text-amber-300" />
              Manual Rule Override (for unexpected physical table play)
            </span>
            <input
              type="checkbox"
              checked={overrideMode}
              onChange={(e) => {
                setOverrideMode(e.target.checked);
                setError(null);
              }}
              className="h-4 w-4 accent-amber-400"
            />
          </label>
          {overrideMode && (
            <input
              type="text"
              placeholder="Optional note (e.g., player accidentally exposed card)..."
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              className="mt-2 w-full rounded-lg border border-amber-500/40 bg-[#0b2e1f] px-2.5 py-1.5 text-xs text-white placeholder:text-emerald-200/40"
            />
          )}
        </div>
      </div>
    </div>
  );
}
