"use client";

import { useState } from "react";
import { CardId, GameState } from "@/types/game";
import { CANONICAL_DECK, formatCardLabel } from "@/features/game/deck";
import { Edit3, X } from "lucide-react";

interface MoveCorrectionModalProps {
  state: GameState;
  onCorrectMove: (params: {
    targetEventId: string;
    correctedPlayerId: string;
    correctedCardId: CardId;
    reason: string;
  }) => void;
  onClose: () => void;
}

export function MoveCorrectionModal({
  state,
  onCorrectMove,
  onClose,
}: MoveCorrectionModalProps) {
  const playEvents = [...state.events]
    .filter((e) => e.payload.type === "CARD_PLAYED")
    .reverse()
    .slice(0, 15);

  const [selectedEventId, setSelectedEventId] = useState<string>(
    playEvents[0]?.id ?? ""
  );
  const selectedEvent = playEvents.find((e) => e.id === selectedEventId);
  const initialPayload =
    selectedEvent?.payload.type === "CARD_PLAYED"
      ? selectedEvent.payload
      : null;

  const [correctedPlayerId, setCorrectedPlayerId] = useState<string>(
    initialPayload?.playerId ?? ""
  );
  const [correctedCardId, setCorrectedCardId] = useState<CardId>(
    initialPayload?.cardId ?? "AS"
  );
  const [reason, setReason] = useState("Manual entry correction");
  const [error, setError] = useState<string | null>(null);

  const handleSelectEvent = (eventId: string) => {
    setSelectedEventId(eventId);
    const ev = playEvents.find((e) => e.id === eventId);
    if (ev?.payload.type === "CARD_PLAYED") {
      setCorrectedPlayerId(ev.payload.playerId);
      setCorrectedCardId(ev.payload.cardId);
    }
    setError(null);
  };

  const handleSubmit = () => {
    if (!selectedEventId) return;
    try {
      onCorrectMove({
        targetEventId: selectedEventId,
        correctedPlayerId,
        correctedCardId,
        reason: reason.trim() || "Manual entry correction",
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Correction caused a rule conflict."
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3">
      <div className="w-full max-w-md rounded-2xl border border-emerald-600/50 bg-[#0b2e1f] p-4 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Edit3 className="h-5 w-5 text-amber-300" />
            <h2 className="text-base font-bold text-white">
              Correct Recorded Move
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-emerald-200 hover:bg-emerald-900/60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {playEvents.length === 0 ? (
          <p className="text-xs text-emerald-200/75">
            No moves have been recorded yet.
          </p>
        ) : (
          <>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-200/80">
                Select Move to Edit
              </label>
              <select
                value={selectedEventId}
                onChange={(e) => handleSelectEvent(e.target.value)}
                className="w-full rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-2.5 text-xs font-medium text-white"
              >
                {playEvents.map((ev) => {
                  const payload = ev.payload;
                  if (payload.type !== "CARD_PLAYED") return null;
                  const p = state.players.find(
                    (x) => x.id === payload.playerId
                  );
                  return (
                    <option key={ev.id} value={ev.id}>
                      Round {payload.roundNumber}:{" "}
                      {p?.displayNameSnapshot ?? "Unknown"} played{" "}
                      {formatCardLabel(payload.cardId)}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-200/80">
                  Player
                </label>
                <select
                  value={correctedPlayerId}
                  onChange={(e) => setCorrectedPlayerId(e.target.value)}
                  className="w-full rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-2.5 text-xs font-medium text-white"
                >
                  {state.players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.displayNameSnapshot}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-200/80">
                  Card
                </label>
                <select
                  value={correctedCardId}
                  onChange={(e) =>
                    setCorrectedCardId(e.target.value as CardId)
                  }
                  className="w-full rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-2.5 text-xs font-medium text-white"
                >
                  {CANONICAL_DECK.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.rank}
                      {c.suitSymbol} ({c.suit})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-200/80">
                Correction Note
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-2 text-xs text-white"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-xl border border-emerald-700 bg-[#071f15] py-2.5 text-xs font-semibold text-emerald-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                className="flex-1 rounded-xl bg-amber-400 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
              >
                Apply & Replay
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
