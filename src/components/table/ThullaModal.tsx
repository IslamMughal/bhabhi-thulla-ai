"use client";

import { useState } from "react";
import { GameState, Suit } from "@/types/game";
import { getSuitMeta } from "@/features/game/deck";
import { PlayingCard } from "@/components/cards/PlayingCard";
import { AlertOctagon, ArrowRight, Check, Undo2 } from "lucide-react";

interface ThullaModalProps {
  state: GameState;
  onConfirm: (recipientId: string) => void;
  onUndoLastCard: () => void;
}

export function ThullaModal({
  state,
  onConfirm,
  onUndoLastCard,
}: ThullaModalProps) {
  const round = state.currentRound;
  const pending = round?.pendingThulla;
  const [selectedRecipientId, setSelectedRecipientId] = useState<string>(
    pending?.suggestedRecipientId ?? ""
  );

  if (!round || !pending) return null;

  const thullaPlayer = state.players.find(
    (p) => p.id === pending.thullaPlayerId
  );
  const recipient = state.players.find((p) => p.id === selectedRecipientId);
  const leadSuitMeta = getSuitMeta(round.leadSuit as Suit);

  // Eligible recipients are players who actually played a card in this round
  const playedPlayerIds = Array.from(
    new Set(round.plays.map((p) => p.playerId))
  );
  const candidateRecipients = state.players.filter((p) =>
    playedPlayerIds.includes(p.id)
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3">
      <div className="w-full max-w-md rounded-2xl border border-rose-400/50 bg-[#0b2e1f] p-4 shadow-2xl space-y-4">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-rose-500/20 p-2.5 text-rose-300">
            <AlertOctagon className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-rose-200">
              Thulla Detected!
            </h2>
            <p className="text-xs text-emerald-100/80">
              Round {round.roundNumber} stopped immediately.{" "}
              <span className="font-semibold text-white">
                {thullaPlayer?.displayNameSnapshot}
              </span>{" "}
              played off-suit against {leadSuitMeta.symbol} {leadSuitMeta.label}.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-emerald-800/70 bg-[#071f15]/80 p-3 space-y-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-200/70">
            Round Pile ({pending.pileCardIds.length} cards to transfer)
          </div>
          <div className="flex flex-wrap gap-2">
            {round.plays.map((play) => {
              const p = state.players.find((x) => x.id === play.playerId);
              const isThullaCard = play.cardId === pending.thullaCardId;
              const isHighest = play.cardId === pending.highestRequiredCardId;
              return (
                <div
                  key={play.eventId}
                  className="flex flex-col items-center gap-1"
                >
                  <PlayingCard
                    cardId={play.cardId}
                    highlighted={isHighest}
                    selected={isThullaCard}
                    badge={
                      isThullaCard
                        ? "THULLA"
                        : isHighest
                          ? "HIGH"
                          : undefined
                    }
                    size="sm"
                  />
                  <span className="text-[10px] text-emerald-100/80">
                    {p?.displayNameSnapshot}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-emerald-100">
            Thulla Recipient (can be corrected if needed):
          </label>
          <div className="grid grid-cols-2 gap-2">
            {candidateRecipients.map((p) => {
              const isSelected = p.id === selectedRecipientId;
              const isSuggested = p.id === pending.suggestedRecipientId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedRecipientId(p.id)}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all ${
                    isSelected
                      ? "border-amber-400 bg-amber-400/20 text-amber-100"
                      : "border-emerald-800 bg-[#071f15]/70 text-emerald-100/80 hover:border-emerald-600"
                  }`}
                >
                  <span className="truncate">{p.displayNameSnapshot}</span>
                  {isSuggested && (
                    <span className="ml-1 rounded bg-emerald-500/30 px-1.5 py-0.5 text-[9px] text-emerald-200">
                      Highest
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {recipient && (
          <div className="flex items-center justify-between rounded-xl bg-amber-500/10 border border-amber-400/30 px-3 py-2 text-xs text-amber-100">
            <span>{recipient.displayNameSnapshot}&apos;s hand</span>
            <span className="flex items-center gap-1.5 font-bold">
              {recipient.currentCardCount} cards
              <ArrowRight className="h-3.5 w-3.5" />
              {recipient.currentCardCount + pending.pileCardIds.length} cards
            </span>
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onUndoLastCard}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-700 bg-[#071f15] px-3.5 py-3 text-xs font-semibold text-emerald-200 hover:bg-emerald-950"
          >
            <Undo2 className="h-4 w-4" />
            Wrong Card
          </button>
          <button
            type="button"
            disabled={!selectedRecipientId}
            onClick={() => onConfirm(selectedRecipientId)}
            className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            Confirm Thulla Transfer
          </button>
        </div>
      </div>
    </div>
  );
}
