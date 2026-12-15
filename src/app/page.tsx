"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PlayingCard } from "@/components/cards/PlayingCard";
import { listFriends, listGames } from "@/lib/db/bhabhi-db";
import { GameState } from "@/types/game";
import {
  Play,
  Users,
  History,
  BarChart3,
  Settings,
  Bot,
  ClipboardList,
  Globe,
  ShieldCheck,
} from "lucide-react";

export default function HomeDashboardPage() {
  const [activeBotGame, setActiveBotGame] = useState<GameState | null>(null);
  const [activeTrackerGame, setActiveTrackerGame] = useState<GameState | null>(
    null
  );
  const [friendCount, setFriendCount] = useState(0);
  const [gameCount, setGameCount] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const load = () => {
      Promise.all([listFriends(), listGames()])
        .then(([friends, games]) => {
          const inProgress = games.filter((g) => g.status === "IN_PROGRESS");
          setActiveBotGame(
            inProgress.find((g) => g.gameMode === "BOT_SOLO") ?? null
          );
          setActiveTrackerGame(
            inProgress.find((g) => g.gameMode !== "BOT_SOLO") ?? null
          );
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
      subtitle="Play Solo vs Bots • Physical Table Tracker"
    >
      <div className="space-y-4">
        {/* Primary Hero: Play Solo vs AI Bots */}
        <section className="felt-table-rail rounded-[28px] p-2 shadow-xl">
          <div className="felt-radial relative overflow-hidden rounded-[22px] border border-amber-400/35 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-300/45 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                  <Bot className="h-3.5 w-3.5" />
                  Play Mode • Solo vs Bots
                </span>
                <h1 className="mt-2 text-xl font-extrabold tracking-tight text-white">
                  Deal &amp; Play Bhabhi Thulla
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-emerald-100/85">
                  Instant shuffled 52-card deal against Casual or Smart AI bots
                  with sound effects, felt animations, and match stats.
                </p>
              </div>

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
              {activeBotGame && (
                <Link
                  href={`/play/${activeBotGame.id}`}
                  className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-3.5 text-sm font-extrabold text-slate-950 shadow-[0_4px_0_#b45309] active:translate-y-0.5 transition-all"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Resume Bot Match (R
                  {activeBotGame.currentRound?.roundNumber ??
                    activeBotGame.roundHistory.length + 1}
                  )
                </Link>
              )}
              <Link
                href="/play"
                className={`flex-1 flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-extrabold transition-all ${
                  activeBotGame
                    ? "border border-amber-400/50 bg-[#082419]/90 text-amber-200 hover:bg-emerald-900/60"
                    : "bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 shadow-[0_4px_0_#b45309] active:translate-y-0.5 hover:brightness-105"
                }`}
              >
                <Bot className="h-4 w-4" />
                Play vs AI Bots
              </Link>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-emerald-600/35 bg-black/25 px-3 py-2 text-[11px] text-emerald-100/80">
              <span className="flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-sky-300" />
                Online Rooms with Friends (Room Codes)
              </span>
              <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                Planned Next
              </span>
            </div>
          </div>
        </section>

        {/* Secondary Mode: Physical Game Tracker */}
        <section className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/90 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-emerald-300" />
                Physical Card Table Tracker
              </h2>
              <p className="text-[11px] text-emerald-200/75">
                Track real-life games with friends, card ownership &amp;
                strategy hints
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            {activeTrackerGame && (
              <Link
                href={`/game/${activeTrackerGame.id}`}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Resume Tracker (R
                {activeTrackerGame.currentRound?.roundNumber ??
                  activeTrackerGame.roundHistory.length + 1}
                )
              </Link>
            )}
            <Link
              href="/game/new"
              className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-emerald-600/70 bg-[#071f15] px-3 py-2.5 text-xs font-bold text-emerald-100 hover:bg-emerald-950"
            >
              <ClipboardList className="h-3.5 w-3.5 text-amber-300" />
              New Physical Game
            </Link>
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
                ? `${gameCount} recorded match${gameCount === 1 ? "" : "es"}`
                : "Bot & physical matches"
            }
          />
          <DashboardCard
            href="/statistics"
            icon={<BarChart3 className="h-5 w-5 text-sky-300" />}
            title="Player Statistics"
            description="Solo vs Bot & friend stats"
          />
          <DashboardCard
            href="/settings"
            icon={<Settings className="h-5 w-5 text-amber-200" />}
            title="Settings & Rules"
            description="Cloud sync, rules & backup"
          />
        </section>

        <section className="rounded-2xl border border-emerald-800/60 bg-[#0b2e1f]/70 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-200">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Authentic Bhabhi Thulla Rules</span>
          </div>
          <p className="text-[11px] text-emerald-100/75">
            Both Play vs Bots and Physical Tracker run on the same deterministic
            52-card engine with Round 1 grace, instant Thulla stops, and
            voluntary hand transfers.
          </p>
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
