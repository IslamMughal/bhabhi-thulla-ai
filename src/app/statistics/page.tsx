"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { listFriends, listGames } from "@/lib/db/bhabhi-db";
import { buildFriendProfilesFromGames } from "@/features/strategy/opponent-profile";
import { FriendProfile, GameState } from "@/types/game";
import { BarChart3, Bot, Info } from "lucide-react";

export default function StatisticsPage() {
  const [friends, setFriends] = useState<FriendProfile[]>([]);
  const [games, setGames] = useState<GameState[]>([]);

  useEffect(() => {
    const load = () => {
      Promise.all([listFriends(), listGames()]).then(([f, g]) => {
        setFriends(f);
        setGames(g);
      });
    };
    load();
    window.addEventListener("bhabhi-cloud-synced", load);
    return () => window.removeEventListener("bhabhi-cloud-synced", load);
  }, []);

  const profiles = useMemo(
    () => buildFriendProfilesFromGames(friends, games),
    [friends, games]
  );

  const botCareerStats = useMemo(() => {
    const botGames = games.filter((g) => g.gameMode === "BOT_SOLO");
    const completed = botGames.filter((g) => g.status === "COMPLETED");
    let wins = 0;
    let bhabhiLosses = 0;
    let thullaGiven = 0;
    let thullaReceived = 0;
    for (const g of botGames) {
      const user = g.players.find((p) => p.isUser);
      if (!user) continue;
      if (g.status === "COMPLETED") {
        if (user.status === "SAFE") wins += 1;
        else if (user.status === "BHABHI") bhabhiLosses += 1;
      }
      const stats = g.playerStats[user.id];
      if (stats) {
        thullaGiven += stats.thullaGiven;
        thullaReceived += stats.thullaReceived;
      }
    }
    return {
      total: botGames.length,
      completed: completed.length,
      wins,
      bhabhiLosses,
      winRate: completed.length > 0 ? Math.round((wins / completed.length) * 100) : 0,
      thullaGiven,
      thullaReceived,
    };
  }, [games]);

  // Recommendation comparison calibration
  const recommendationStats = useMemo(() => {
    let total = 0;
    let followed = 0;
    for (const g of games) {
      for (const r of g.recommendations) {
        if (r.actualPlayedCardId) {
          total += 1;
          if (r.actualPlayedCardId === r.suggestedCardId) {
            followed += 1;
          }
        }
      }
    }
    return { total, followed };
  }, [games]);

  return (
    <AppShell
      title="Player Statistics"
      subtitle="Aggregated by friend identity across all seating positions"
    >
      <div className="space-y-4">
        {/* Solo vs Bots Career Summary */}
        <section className="rounded-2xl border border-amber-400/35 bg-[#0b2e1f]/95 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
              <Bot className="h-4 w-4" />
              <span>Solo vs Bots Career</span>
            </div>
            <span className="text-[11px] text-emerald-200/80">
              {botCareerStats.total} match(es)
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <StatBox label="Finished" value={botCareerStats.completed} />
            <StatBox label="Escaped Safe" value={botCareerStats.wins} />
            <StatBox label="Safe Rate" value={`${botCareerStats.winRate}%`} />
            <StatBox label="Bhabhi Losses" value={botCareerStats.bhabhiLosses} />
            <StatBox label="Thullas Given" value={botCareerStats.thullaGiven} />
            <StatBox label="Thullas Caught" value={botCareerStats.thullaReceived} />
          </div>
        </section>

        <section className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/90 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
            <Info className="h-4 w-4" />
            <span>Advisory Calibration Summary</span>
          </div>
          <p className="text-xs text-emerald-100/80">
            Recorded recommendations:{" "}
            <strong className="text-white">{recommendationStats.total}</strong>{" "}
            • Followed top suggestion:{" "}
            <strong className="text-white">
              {recommendationStats.followed}
            </strong>
            {recommendationStats.total > 0 &&
              ` (${Math.round(
                (recommendationStats.followed / recommendationStats.total) * 100
              )}%)`}
          </p>
        </section>

        {profiles.length === 0 ? (
          <div className="rounded-2xl border border-emerald-800/60 bg-[#0b2e1f]/60 p-6 text-center text-xs text-emerald-200/75 space-y-2">
            <BarChart3 className="h-7 w-7 mx-auto text-emerald-400/70" />
            <p>
              Add friend profiles and play games to track seat-independent
              statistics.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {profiles.map((p) => (
              <div
                key={p.friendId}
                className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/90 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-800 text-sm font-extrabold text-amber-300">
                      {p.avatar}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">{p.name}</h3>
                      <p className="text-[11px] text-emerald-200/75">
                        {p.gamesPlayed} game(s) • {p.completedGames} finished
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      p.sampleLabel === "Established"
                        ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/30"
                        : p.sampleLabel === "Early pattern"
                          ? "bg-amber-500/20 text-amber-200 border border-amber-400/30"
                          : "bg-slate-700/50 text-slate-300"
                    }`}
                  >
                    {p.sampleLabel}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <StatBox label="Thulla Given" value={p.thullaGivenTotal} />
                  <StatBox
                    label="Thulla Caught"
                    value={p.thullaReceivedTotal}
                  />
                  <StatBox label="Bhabhi Finishes" value={p.bhabhiCount} />
                  <StatBox
                    label="Avg Start Cards"
                    value={p.avgStartingCards}
                  />
                  <StatBox
                    label="Off-Suit Rate"
                    value={`${Math.round(p.offSuitRate * 100)}%`}
                  />
                  <StatBox
                    label="Transfers Accepted"
                    value={p.transfersAcceptedTotal}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

function StatBox({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-emerald-800/60 bg-[#071f15]/80 px-2 py-2">
      <div className="text-sm font-extrabold text-amber-300">{value}</div>
      <div className="text-[10px] text-emerald-200/75">{label}</div>
    </div>
  );
}
