"use client";

import { useState } from "react";
import { GameState } from "@/types/game";
import { canPerformVoluntaryTransfer } from "@/features/game/hand-transfer";
import { ArrowRight, Check, Handshake, X } from "lucide-react";

interface TransferModalProps {
  state: GameState;
  onAccept: (requesterId: string, giverId: string) => void;
  onReject: (requesterId: string, giverId: string) => void;
  onClose: () => void;
}

export function TransferModal({
  state,
  onAccept,
  onReject,
  onClose,
}: TransferModalProps) {
  const activePlayers = state.players.filter((p) => p.status === "ACTIVE");
  const [requesterId, setRequesterId] = useState<string>(
    state.nextRoundStarterId ?? activePlayers[0]?.id ?? ""
  );
  const [giverId, setGiverId] = useState<string>(
    activePlayers.find((p) => p.id !== (state.nextRoundStarterId ?? activePlayers[0]?.id))
      ?.id ?? ""
  );

  const requester = activePlayers.find((p) => p.id === requesterId);
  const giver = activePlayers.find((p) => p.id === giverId);

  const eligibility =
    requester && giver
      ? canPerformVoluntaryTransfer(state, requester.id, giver.id)
      : { allowed: false, reason: "Select two active players." };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3">
      <div className="w-full max-w-md rounded-2xl border border-emerald-600/50 bg-[#0b2e1f] p-4 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Handshake className="h-5 w-5 text-amber-300" />
            <h2 className="text-base font-bold text-white">
              Voluntary Hand Transfer
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-emerald-200 hover:bg-emerald-900/60"
            aria-label="Close transfer modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-xs text-emerald-100/80">
          Before the next round starts, an active player may request all
          remaining cards from another active player. If accepted, the giver
          becomes Safe.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-200/80">
              Requester (Receives)
            </label>
            <select
              value={requesterId}
              onChange={(e) => setRequesterId(e.target.value)}
              className="w-full rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-2.5 text-xs font-semibold text-white"
            >
              {activePlayers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayNameSnapshot} ({p.currentCardCount})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-200/80">
              Requested Giver
            </label>
            <select
              value={giverId}
              onChange={(e) => setGiverId(e.target.value)}
              className="w-full rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-2.5 text-xs font-semibold text-white"
            >
              {activePlayers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayNameSnapshot} ({p.currentCardCount})
                </option>
              ))}
            </select>
          </div>
        </div>

        {requester && giver && eligibility.allowed ? (
          <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 space-y-1.5 text-xs">
            <div className="font-semibold text-amber-200">
              If Accepted (Full-Hand Transfer):
            </div>
            <div className="flex items-center justify-between text-emerald-100">
              <span>{requester.displayNameSnapshot}</span>
              <span className="flex items-center gap-1 font-bold">
                {requester.currentCardCount} <ArrowRight className="h-3 w-3" />{" "}
                {requester.currentCardCount + giver.currentCardCount} cards
              </span>
            </div>
            <div className="flex items-center justify-between text-emerald-100">
              <span>{giver.displayNameSnapshot}</span>
              <span className="flex items-center gap-1 font-bold text-emerald-300">
                {giver.currentCardCount} <ArrowRight className="h-3 w-3" /> 0
                cards (SAFE)
              </span>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {eligibility.reason}
          </div>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            disabled={!requester || !giver || requester.id === giver.id}
            onClick={() => onReject(requesterId, giverId)}
            className="flex-1 rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-3 text-xs font-semibold text-emerald-100 hover:bg-emerald-950 disabled:opacity-40"
          >
            Record Rejected
          </button>
          <button
            type="button"
            disabled={!eligibility.allowed}
            onClick={() => onAccept(requesterId, giverId)}
            className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 py-3 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-40"
          >
            <Check className="h-4 w-4" />
            Confirm Accepted
          </button>
        </div>
      </div>
    </div>
  );
}
