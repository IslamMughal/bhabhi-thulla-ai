"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { PlayingCard } from "@/components/cards/PlayingCard";
import { createShuffledBotGame, BOT_ROSTER } from "@/features/bots/bot-ai";
import { getAppSettings, saveGameState } from "@/lib/db/bhabhi-db";
import { playButtonTap, playTurnChime } from "@/lib/audio/sound-effects";
import { BotDifficulty, DEFAULT_RULE_CONFIG, RuleConfig, TurnDirection } from "@/types/game";
import {
  Bot,
  Cpu,
  Globe,
  Play,
  RotateCcw,
  RotateCw,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";

export default function PlayArenaSetupPage() {
  const router = useRouter();
  const [playerCount, setPlayerCount] = useState(4);
  const [difficulty, setDifficulty] = useState<BotDifficulty>("SMART");
  const [delayMs, setDelayMs] = useState(700);
  const [userDisplayName, setUserDisplayName] = useState("You");
  const [rulesConfig, setRulesConfig] = useState<RuleConfig>(DEFAULT_RULE_CONFIG);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    getAppSettings().then((s) => {
      setUserDisplayName(s.userDisplayName || "You");
      setRulesConfig(s.defaultRulesConfig);
    });
  }, []);

  const handleStartBotMatch = async () => {
    setStarting(true);
    playTurnChime();
    const gameId = `bot-${Date.now()}`;
    const state = createShuffledBotGame({
      gameId,
      playerCount,
      userDisplayName,
      difficulty,
      delayMs,
      rulesConfig,
    });
    await saveGameState(state);
    router.push(`/play/${gameId}?deal=1`);
  };

  const baseCards = Math.floor(52 / playerCount);
  const extraSeats = 52 % playerCount;

  return (
    <AppShell
      title="Play Bhabhi Thulla"
      subtitle="Solo vs AI Bots • Instant 52-card deal"
    >
      <div className="space-y-4">
        {/* Hero Mode Banner */}
        <section className="felt-table-rail rounded-[28px] p-2 shadow-xl">
          <div className="felt-radial rounded-[22px] border border-amber-400/35 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-300/40 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                  <Bot className="h-3.5 w-3.5" />
                  Solo vs AI Bots
                </span>
                <h1 className="mt-2 text-lg font-extrabold text-white">
                  Deal &amp; Play Immediately
                </h1>
                <p className="text-xs text-emerald-100/80">
                  Cards are shuffled and dealt automatically. Bots take turns on
                  the felt while you tap cards from your hand.
                </p>
              </div>
              <div className="animate-float-slow hidden sm:flex shrink-0 pr-1">
                <div className="-rotate-12">
                  <PlayingCard cardId="AS" size="sm" highlighted />
                </div>
                <div className="-ml-4 rotate-12">
                  <PlayingCard cardId="AH" size="sm" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Player Count */}
        <section className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/90 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-amber-300" />
              <h2 className="text-sm font-bold text-white">
                Table Size ({playerCount} Players)
              </h2>
            </div>
            <span className="text-[11px] text-emerald-200/80">
              {extraSeats === 0
                ? `${baseCards} cards each`
                : `${baseCards + 1} / ${baseCards} cards`}
            </span>
          </div>

          <div className="grid grid-cols-6 gap-2">
            {[3, 4, 5, 6, 7, 8].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  playButtonTap();
                  setPlayerCount(n);
                }}
                className={`rounded-xl border py-2.5 text-sm font-extrabold transition-all ${
                  playerCount === n
                    ? "border-amber-400 bg-amber-400 text-slate-950 shadow-md"
                    : "border-emerald-800 bg-[#071f15] text-emerald-100 hover:border-emerald-600"
                }`}
              >
                {n}
              </button>
            ))}
          </div>

          {/* Seat preview */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            <span className="rounded-full bg-sky-500/20 border border-sky-400/35 px-2.5 py-1 text-[11px] font-bold text-sky-200">
              {userDisplayName} (You)
            </span>
            {Array.from({ length: playerCount - 1 }).map((_, idx) => {
              const bot = BOT_ROSTER[idx % BOT_ROSTER.length];
              return (
                <span
                  key={bot.name}
                  className="rounded-full bg-[#071f15] border border-emerald-700/70 px-2.5 py-1 text-[11px] font-semibold text-emerald-100"
                >
                  🤖 {bot.name}
                </span>
              );
            })}
          </div>
        </section>

        {/* Bot Difficulty & Speed */}
        <section className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/90 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-amber-300" />
            <h2 className="text-sm font-bold text-white">Bot Intelligence</h2>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                playButtonTap();
                setDifficulty("CASUAL");
              }}
              className={`rounded-xl border p-3 text-left transition-all ${
                difficulty === "CASUAL"
                  ? "border-amber-400 bg-amber-400/15 text-amber-100"
                  : "border-emerald-800 bg-[#071f15] text-emerald-200/80"
              }`}
            >
              <div className="text-xs font-extrabold">Casual Bots</div>
              <div className="text-[11px] opacity-80 mt-0.5">
                Relaxed random legal plays. Great for quick fun.
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                playButtonTap();
                setDifficulty("SMART");
              }}
              className={`rounded-xl border p-3 text-left transition-all ${
                difficulty === "SMART"
                  ? "border-amber-400 bg-amber-400/15 text-amber-100"
                  : "border-emerald-800 bg-[#071f15] text-emerald-200/80"
              }`}
            >
              <div className="text-xs font-extrabold flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                Smart AI Bots
              </div>
              <div className="text-[11px] opacity-80 mt-0.5">
                Ducks high cards, tracks voids &amp; dumps Aces on Thullas.
              </div>
            </button>
          </div>

          <div className="space-y-1.5 pt-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-100">
              <Zap className="h-3.5 w-3.5 text-amber-300" />
              Bot Thinking Speed
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "Fast", ms: 350 },
                { label: "Normal", ms: 700 },
                { label: "Relaxed", ms: 1200 },
              ].map((opt) => (
                <button
                  key={opt.ms}
                  type="button"
                  onClick={() => {
                    playButtonTap();
                    setDelayMs(opt.ms);
                  }}
                  className={`rounded-xl border py-2 text-xs font-bold ${
                    delayMs === opt.ms
                      ? "border-amber-400 bg-amber-400/20 text-amber-200"
                      : "border-emerald-800 bg-[#071f15] text-emerald-200/75"
                  }`}
                >
                  {opt.label} ({opt.ms}ms)
                </button>
              ))}
            </div>
          </div>

          {/* Turn direction */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            {(["RIGHT_TO_LEFT", "LEFT_TO_RIGHT"] as TurnDirection[]).map(
              (dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() =>
                    setRulesConfig((r) => ({ ...r, turnDirection: dir }))
                  }
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold ${
                    rulesConfig.turnDirection === dir
                      ? "border-amber-400 bg-amber-400/20 text-amber-200"
                      : "border-emerald-800 bg-[#071f15] text-emerald-200/75"
                  }`}
                >
                  {dir === "RIGHT_TO_LEFT" ? (
                    <RotateCcw className="h-3.5 w-3.5" />
                  ) : (
                    <RotateCw className="h-3.5 w-3.5" />
                  )}
                  {dir === "RIGHT_TO_LEFT" ? "Right-to-Left" : "Left-to-Right"}
                </button>
              )
            )}
          </div>
        </section>

        <button
          type="button"
          disabled={starting}
          onClick={handleStartBotMatch}
          className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 px-5 py-4 text-base font-extrabold text-slate-950 shadow-[0_4px_0_#b45309] active:translate-y-0.5 hover:brightness-105 disabled:opacity-50 transition-all"
        >
          <Play className="h-5 w-5 fill-current" />
          {starting ? "Shuffling & Dealing..." : "Deal 52 Cards & Play"}
        </button>

        {/* Online Rooms Roadmap Note */}
        <section className="rounded-2xl border border-emerald-800/60 bg-[#0b2e1f]/65 p-3.5 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-200">
              <Globe className="h-4 w-4 text-sky-300" />
              <span>Online Multiplayer Rooms (Next Phase)</span>
            </div>
            <p className="text-[11px] text-emerald-200/75">
              Room-code lobbies backed by your Neon Postgres database (for
              human friends + optional AI bots) can be added whenever you are
              ready.
            </p>
          </div>
          <Link
            href="/game/new"
            className="shrink-0 rounded-xl border border-emerald-700 bg-[#071f15] px-2.5 py-1.5 text-[11px] font-bold text-emerald-100 hover:bg-emerald-950"
          >
            Physical Tracker
          </Link>
        </section>
      </div>
    </AppShell>
  );
}
