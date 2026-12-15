"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import {
  deleteGameById,
  exportBackupJson,
  listGames,
} from "@/lib/db/bhabhi-db";
import { GameState } from "@/types/game";
import { Download, Play, Trash2, Trophy } from "lucide-react";

export default function HistoryPage() {
  const [games, setGames] = useState<GameState[]>([]);

  const refresh = async () => {
    const data = await listGames();
    setGames(data);
  };

  useEffect(() => {
    refresh();
    const onSynced = () => {
      refresh();
    };
    window.addEventListener("bhabhi-cloud-synced", onSynced);
    return () => window.removeEventListener("bhabhi-cloud-synced", onSynced);
  }, []);

  const handleExport = async () => {
    const json = await exportBackupJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bhabhi-thulla-backup-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (id: string) => {
    await deleteGameById(id);
    await refresh();
  };

  return (
    <AppShell
      title="Game History"
      subtitle="Recorded games and immutable event streams"
      rightAction={
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1 rounded-xl border border-emerald-700 bg-[#071f15] px-2.5 py-1.5 text-[11px] font-bold text-emerald-100 hover:bg-emerald-950"
        >
          <Download className="h-3.5 w-3.5" />
          Export JSON
        </button>
      }
    >
      <div className="space-y-3">
        {games.length === 0 ? (
          <div className="rounded-2xl border border-emerald-800/60 bg-[#0b2e1f]/70 p-6 text-center space-y-3">
            <p className="text-xs text-emerald-200/80">
              No games recorded yet. Start a new game to track rounds and
              statistics.
            </p>
            <Link
              href="/game/new"
              className="inline-block rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950"
            >
              Start First Game
            </Link>
          </div>
        ) : (
          games.map((g) => {
            const bhabhi = g.players.find((p) => p.id === g.bhabhiPlayerId);
            const isComplete = g.status === "COMPLETED";
            return (
              <div
                key={g.id}
                className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/90 p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          isComplete
                            ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/30"
                            : "bg-amber-400/20 text-amber-200 border border-amber-400/40"
                        }`}
                      >
                        {isComplete ? "Completed" : "In Progress"}
                      </span>
                      <span className="rounded-full bg-sky-500/15 border border-sky-400/30 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                        {g.gameMode === "BOT_SOLO"
                          ? "Solo vs Bots"
                          : "Physical Tracker"}
                      </span>
                      <span className="text-[11px] text-emerald-200/70">
                        {new Date(g.startedAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="mt-1.5 text-xs font-bold text-white">
                      {g.players.map((p) => p.displayNameSnapshot).join(", ")}
                    </div>
                    <div className="mt-0.5 text-[11px] text-emerald-200/75">
                      {g.roundHistory.length} round(s) • {g.events.length}{" "}
                      events • Rules v{g.rulesConfig.rulesVersion}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(g.id)}
                    className="rounded-lg p-1.5 text-rose-300 hover:bg-rose-950/60"
                    aria-label="Delete game"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {bhabhi && (
                  <div className="flex items-center gap-1.5 text-xs text-rose-200 font-semibold">
                    <Trophy className="h-3.5 w-3.5 text-rose-300" />
                    Bhabhi: {bhabhi.displayNameSnapshot} (
                    {bhabhi.currentCardCount} cards)
                  </div>
                )}

                {g.notes && (
                  <p className="text-[11px] italic text-emerald-100/75 bg-[#071f15]/70 rounded-lg px-2.5 py-1.5">
                    &ldquo;{g.notes}&rdquo;
                  </p>
                )}

                <Link
                  href={
                    g.gameMode === "BOT_SOLO"
                      ? `/play/${g.id}`
                      : `/game/${g.id}`
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400/90 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
                >
                  <Play className="h-3.5 w-3.5" />
                  {isComplete ? "View Summary" : "Resume Game"}
                </Link>
              </div>
            );
          })
        )}
      </div>
    </AppShell>
  );
}
