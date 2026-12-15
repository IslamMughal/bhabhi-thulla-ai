"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import {
  getLatestActiveGame,
  listFriends,
  listGames,
} from "@/lib/db/bhabhi-db";
import { GameState } from "@/types/game";
import { PlayingCard } from "@/components/cards/PlayingCard";
import {
  Play,
  PlusCircle,
  Users,
  History,
  BarChart3,
  Settings,
  Sparkles,
  ShieldCheck,
} from "lucide-react";

export default function HomeDashboardPage() {
  const [activeGame, setActiveGame] = useState<GameState | null>(null);
  const [friendCount, setFriendCount] = useState(0);
  const [gameCount, setGameCount] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const load = () => {
      Promise.all([getLatestActiveGame(), listFriends(), listGames()])
        .then(([active, friends, games]) => {
          setActiveGame(active ?? null);
          setFriendCount(friends.length);
          setGameCount(games.length);
          setLoaded(true);
        })
        .catch(() => setLoaded(true));
    };
    load();
    window.addEventListener("bhabhi-cloud-synced", load);
    return () => window.removeEventListener("bhabhi-cloud-synced", load);
  }, []);

  return (
    <AppShell
      title="Bhabhi Thulla AI"
      subtitle="Personal Strategy Assistant • Physical Game Tracker"
    >
      <div className="space-y-4">
        {/* Hero Card Table Banner */}
        <section className="felt-table-rail rounded-[28px] p-2 shadow-xl">
          <div className="felt-radial relative overflow-hidden rounded-[22px] border border-amber-400/35 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-400/35 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                  <Sparkles className="h-3 w-3" />
                  Offline-First Felt Table
                </span>
                <h1 className="mt-2 text-xl font-extrabold tracking-tight text-white">
                  Track every card, Thulla &amp; friend pattern
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-emerald-100/80">
                  Record your physical table manually, track exact card
                  ownership, and get optional explainable move advice.
                </p>
              </div>

              {/* Animated Fanned Card Graphic */}
              <div
                aria-hidden="true"
                className="animate-float-slow hidden xs:flex sm:flex items-center shrink-0 pr-1 pt-2"
              >
                <div className="-rotate-12 translate-y-1">
                  <PlayingCard cardId="KH" size="sm" />
                </div>
                <div className="-ml-4 z-10 -translate-y-1">
                  <PlayingCard cardId="AS" size="sm" highlighted />
                </div>
                <div className="-ml-4 rotate-12 translate-y-1">
                  <PlayingCard cardId="QD" size="sm" />
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              {activeGame && (
                <Link
                  href={`/game/${activeGame.id}`}
                  className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-3.5 text-sm font-extrabold text-slate-950 shadow-[0_4px_0_#b45309] active:translate-y-0.5 hover:brightness-105 transition-all"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Resume Game (Round{" "}
                  {activeGame.currentRound?.roundNumber ??
                    activeGame.roundHistory.length + 1}
                  )
                </Link>
              )}
              <Link
                href="/game/new"
                className={`flex-1 flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-extrabold transition-all ${
                  activeGame
                    ? "border border-amber-400/50 bg-[#082419]/90 text-amber-200 hover:bg-emerald-900/60"
                    : "bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 shadow-[0_4px_0_#b45309] active:translate-y-0.5 hover:brightness-105"
                }`}
              >
                <PlusCircle className="h-4 w-4" />
                New Game Setup
              </Link>
            </div>
          </div>
        </section>

        {/* Dashboard Menu Grid */}
        <section className="grid grid-cols-2 gap-3">
          <DashboardCard
            href="/friends"
            icon={<Users className="h-5 w-5 text-amber-300" />}
            title="Friends"
            description={
              loaded
                ? `${friendCount} saved friend profile${friendCount === 1 ? "" : "s"}`
                : "Reusable player profiles"
            }
          />
          <DashboardCard
            href="/history"
            icon={<History className="h-5 w-5 text-emerald-300" />}
            title="Game History"
            description={
              loaded
                ? `${gameCount} recorded game${gameCount === 1 ? "" : "s"}`
                : "Replay & inspect past games"
            }
          />
          <DashboardCard
            href="/statistics"
            icon={<BarChart3 className="h-5 w-5 text-sky-300" />}
            title="Player Statistics"
            description="Seat-independent friend tendencies"
          />
          <DashboardCard
            href="/settings"
            icon={<Settings className="h-5 w-5 text-amber-200" />}
            title="Settings & Rules"
            description="Turn order, edge cases & backup"
          />
        </section>

        {/* Core guarantees */}
        <section className="rounded-2xl border border-emerald-800/60 bg-[#0b2e1f]/70 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-200">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Confirmed Rules &amp; Integrity</span>
          </div>
          <ul className="space-y-1 text-xs text-emerald-100/75 list-disc pl-4">
            <li>
              52-card ownership ledger: every card is strictly in a hand, on the
              table, in waste, or unseen.
            </li>
            <li>
              Round 1 Ace of Spades grace rule: no Thulla awarded in Round 1.
            </li>
            <li>
              Hidden opponent cards are never guessed as facts—probabilities
              always display uncertainty.
            </li>
          </ul>
        </section>
      </div>
    </AppShell>
  );
}

function DashboardCard({
  href,
  icon,
  title,
  description,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/85 p-4 hover:border-amber-400/50 hover:bg-[#0e3927] transition-all space-y-2"
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#071f15] border border-emerald-800/70">
        {icon}
      </div>
      <div>
        <h2 className="text-sm font-bold text-white">{title}</h2>
        <p className="text-[11px] text-emerald-200/75 mt-0.5">{description}</p>
      </div>
    </Link>
  );
}
