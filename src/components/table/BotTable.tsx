"use client";

import { CardId, GamePlayer, GameState, Suit } from "@/types/game";
import { getSuitMeta } from "@/features/game/deck";
import { getOrderedPlayersBySeat } from "@/features/game/turn-order";
import {
  MiniCardBackFan,
  PlayingCard,
} from "@/components/cards/PlayingCard";
import {
  ArrowRightLeft,
  Bot,
  Crown,
  Flame,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  Skull,
} from "lucide-react";

interface BotTableProps {
  state: GameState;
  userPlayer: GamePlayer;
  userHand: CardId[];
  legalMovesSet: Set<CardId>;
  suggestedCardId?: CardId | null;
  onPlayUserCard: (cardId: CardId) => void;
}

export function BotTable({
  state,
  userPlayer,
  userHand,
  legalMovesSet,
  suggestedCardId = null,
  onPlayUserCard,
}: BotTableProps) {
  const ordered = getOrderedPlayersBySeat(state.players);
  const userIdx = ordered.findIndex((p) => p.id === userPlayer.id);
  const ringPlayers =
    userIdx > 0
      ? [...ordered.slice(userIdx), ...ordered.slice(0, userIdx)]
      : ordered;

  const opponents = ringPlayers.slice(1);
  const round = state.currentRound;
  const leadSuitMeta = round?.leadSuit ? getSuitMeta(round.leadSuit) : null;
  const starterId = round?.starterPlayerId ?? state.nextRoundStarterId;

  const isUserTurn =
    state.phase === "PLAYING_ROUND" &&
    state.currentTurnPlayerId === userPlayer.id;
  const isThullaPending = state.phase === "THULLA_CONFIRMATION";
  const wasteLayers = Math.min(4, Math.ceil(state.wastePile.length / 8));

  const currentActor = state.players.find(
    (p) => p.id === state.currentTurnPlayerId
  );

  return (
    <div className="space-y-3">
      <div
        className={`felt-table-rail rounded-[28px] p-2 sm:p-2.5 transition-transform ${
          isThullaPending ? "animate-thulla-shake" : ""
        }`}
      >
        <div className="felt-radial relative overflow-hidden rounded-[22px] border-2 border-amber-300/35 p-3 sm:p-4 space-y-3">
          {/* Corner suit watermarks */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-2 left-3 text-xl text-amber-200/10 select-none"
          >
            ♠
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-2 right-3 text-xl text-rose-300/10 select-none"
          >
            ♥
          </div>

          {/* Top HUD */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 rounded-full border border-amber-300/20 bg-black/35 px-2.5 py-1 text-emerald-100">
              {state.rulesConfig.turnDirection === "RIGHT_TO_LEFT" ? (
                <RotateCcw className="h-3.5 w-3.5 text-amber-300" />
              ) : (
                <RotateCw className="h-3.5 w-3.5 text-amber-300" />
              )}
              <span className="font-semibold text-[11px]">
                {state.botConfig?.difficulty === "CASUAL"
                  ? "Casual Bots"
                  : "Smart AI Bots"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 rounded-full border border-emerald-500/25 bg-black/35 px-2.5 py-1">
                <div className="relative h-4 w-3.5" aria-hidden="true">
                  {wasteLayers === 0 ? (
                    <span className="inline-block h-4 w-3 rounded-[2px] border border-dashed border-emerald-500/40" />
                  ) : (
                    Array.from({ length: wasteLayers }).map((_, i) => (
                      <span
                        key={i}
                        style={{ top: -i, left: i * 0.8 }}
                        className="absolute h-4 w-3 rounded-[2px] border border-amber-200/60 card-back-pattern shadow"
                      />
                    ))
                  )}
                </div>
                <span className="text-[11px] text-emerald-100">
                  Waste:{" "}
                  <strong className="text-amber-300">
                    {state.wastePile.length}
                  </strong>
                </span>
              </div>

              <span className="rounded-full border border-emerald-500/25 bg-black/35 px-2.5 py-1 text-[11px] text-emerald-100">
                Round:{" "}
                <strong className="text-white">
                  {round?.roundNumber ?? state.roundHistory.length}
                </strong>
              </span>
            </div>
          </div>

          {/* Bot Opponents */}
          <div
            className={`relative z-10 grid gap-2 ${
              opponents.length <= 2
                ? "grid-cols-2"
                : opponents.length === 3
                  ? "grid-cols-3"
                  : "grid-cols-2 sm:grid-cols-4"
            }`}
          >
            {opponents.map((bot) => {
              const isTurn =
                state.phase === "PLAYING_ROUND" &&
                state.currentTurnPlayerId === bot.id;
              const isStarter = starterId === bot.id;
              const voidsMap = state.inferredSuitVoid[bot.id] ?? {};
              const inferredVoids = (Object.keys(voidsMap) as Suit[]).filter(
                (s) => voidsMap[s]
              );

              return (
                <div
                  key={bot.id}
                  className={`rounded-2xl border p-2.5 transition-all duration-150 ${
                    isTurn
                      ? "animate-turn-pulse border-amber-300 bg-gradient-to-br from-amber-400/20 to-emerald-900/90 ring-2 ring-amber-400/70 shadow-lg"
                      : bot.status === "SAFE"
                        ? "border-emerald-500/35 bg-emerald-950/55 opacity-75"
                        : bot.status === "BHABHI"
                          ? "border-rose-400 bg-gradient-to-br from-rose-950/90 to-rose-900/70 shadow-lg"
                          : "border-emerald-700/60 bg-[#072116]/85"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-black shadow ${
                        isTurn
                          ? "bg-amber-400 text-slate-950"
                          : bot.status === "SAFE"
                            ? "bg-emerald-600/70 text-emerald-100"
                            : bot.status === "BHABHI"
                              ? "bg-rose-500 text-white"
                              : "bg-emerald-800 text-amber-200 border border-amber-300/25"
                      }`}
                    >
                      <Bot className="h-4 w-4" />
                      {isStarter && bot.status === "ACTIVE" && (
                        <span
                          title="Round Starter"
                          className="absolute -top-1.5 -right-1 rounded-full bg-amber-400 p-0.5 text-slate-950 shadow"
                        >
                          <Crown className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold text-white truncate">
                        {bot.displayNameSnapshot}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-emerald-200/85">
                        {bot.status === "SAFE" ? (
                          <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Safe #{bot.safeOrder}
                          </span>
                        ) : bot.status === "BHABHI" ? (
                          <span className="inline-flex items-center gap-1 text-rose-300 font-extrabold">
                            <Flame className="h-3.5 w-3.5" />
                            BHABHI
                          </span>
                        ) : (
                          <>
                            <MiniCardBackFan count={bot.currentCardCount} />
                            <span>
                              <strong className="text-white">
                                {bot.currentCardCount}
                              </strong>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {(isTurn || inferredVoids.length > 0) && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      {isTurn && (
                        <span className="rounded-full bg-amber-400/90 px-2 py-0.5 text-[9px] font-black uppercase text-slate-950">
                          Thinking...
                        </span>
                      )}
                      {inferredVoids.map((suit) => (
                        <span
                          key={suit}
                          className="rounded-full bg-rose-500/20 border border-rose-400/35 px-1.5 py-0.5 text-[9px] font-bold text-rose-200"
                        >
                          No {getSuitMeta(suit).symbol}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Center Pot */}
          <div className="relative z-10 rounded-3xl border border-amber-300/25 bg-black/30 px-3 py-4 text-center shadow-inner space-y-3">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {round ? (
                <>
                  <span className="rounded-full bg-emerald-500/20 border border-emerald-400/35 px-3 py-0.5 text-[11px] font-bold text-emerald-100">
                    Round {round.roundNumber}
                    {round.isFirstRound ? " • Ace of Spades Grace" : ""}
                  </span>
                  {leadSuitMeta ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-300/50 px-3 py-0.5 text-[11px] font-extrabold text-amber-200">
                      <span
                        className={
                          leadSuitMeta.color === "red"
                            ? "text-rose-400 text-sm leading-none"
                            : "text-white text-sm leading-none"
                        }
                      >
                        {leadSuitMeta.symbol}
                      </span>
                      Required: {leadSuitMeta.label}
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-700/60 px-2.5 py-0.5 text-[11px] text-slate-200">
                      Lead any card
                    </span>
                  )}
                </>
              ) : state.phase === "PRE_ROUND" ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-300/50 px-3 py-1 text-xs font-bold text-amber-200">
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                  Pre-Round • Next Starter:{" "}
                  {state.players.find((p) => p.id === state.nextRoundStarterId)
                    ?.displayNameSnapshot ?? "—"}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/25 border border-rose-400/50 px-3 py-1 text-xs font-bold text-rose-200">
                  <Skull className="h-3.5 w-3.5" />
                  Match Complete
                </span>
              )}
            </div>

            {round && round.plays.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1 min-h-[76px]">
                {round.plays.map((play, idx) => {
                  const p = state.players.find((x) => x.id === play.playerId);
                  const fanAngle = (idx - (round.plays.length - 1) / 2) * 3.5;
                  const isThullaCard = play.legalFollowStatus === "THULLA";
                  return (
                    <div
                      key={play.eventId}
                      style={{ transform: `rotate(${fanAngle}deg)` }}
                      className="animate-card-deal flex flex-col items-center gap-1"
                    >
                      <PlayingCard
                        cardId={play.cardId}
                        size="sm"
                        selected={isThullaCard}
                        badge={isThullaCard ? "THULLA" : undefined}
                      />
                      <span className="rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-semibold text-emerald-100 max-w-[70px] truncate">
                        {p?.displayNameSnapshot}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center min-h-[68px] text-xs text-emerald-200/75">
                {round ? (
                  isUserTurn ? (
                    <span className="font-bold text-amber-300">
                      Your turn! Tap a highlighted card in your hand below.
                    </span>
                  ) : (
                    <span>
                      Waiting for{" "}
                      <strong className="text-white">
                        {currentActor?.displayNameSnapshot ?? "bot"}
                      </strong>
                      ...
                    </span>
                  )
                ) : state.phase === "PRE_ROUND" ? (
                  <span>Ready for Round {state.roundHistory.length + 1}.</span>
                ) : (
                  <span>See final match standings below.</span>
                )}
              </div>
            )}
          </div>

          {/* User Status Pill inside Felt */}
          <div
            className={`relative z-10 flex items-center justify-between rounded-2xl border px-3 py-2 transition-all ${
              isUserTurn
                ? "animate-turn-pulse border-amber-300 bg-amber-400/15"
                : userPlayer.status === "SAFE"
                  ? "border-emerald-500/40 bg-emerald-950/60"
                  : userPlayer.status === "BHABHI"
                    ? "border-rose-400 bg-rose-950/70"
                    : "border-emerald-700/60 bg-black/30"
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/25 border border-sky-400/40 text-xs font-black text-sky-200">
                {userPlayer.avatarSnapshot}
              </span>
              <div>
                <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                  {userPlayer.displayNameSnapshot}
                  {starterId === userPlayer.id &&
                    userPlayer.status === "ACTIVE" && (
                      <Crown className="h-3.5 w-3.5 text-amber-300" />
                    )}
                </div>
                <div className="text-[11px] text-emerald-200/80">
                  {userPlayer.status === "SAFE"
                    ? `Safe #${userPlayer.safeOrder}`
                    : userPlayer.status === "BHABHI"
                      ? "BHABHI"
                      : `${userHand.length} card(s) in hand`}
                </div>
              </div>
            </div>

            {isUserTurn && (
              <span className="rounded-full bg-amber-400 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-slate-950 shadow">
                Your Turn
              </span>
            )}
          </div>
        </div>
      </div>

      {/* User's Interactive Hand Tray */}
      {state.phase !== "GAME_OVER" && (
        <section className="rounded-2xl border border-emerald-800/75 bg-[#0b2e1f]/95 p-3 space-y-2.5 shadow-lg">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-white">
              Your Hand ({userHand.length})
            </span>
            <span className="text-[11px] text-emerald-200/80">
              {isUserTurn
                ? leadSuitMeta
                  ? `Tap a ${leadSuitMeta.symbol} ${leadSuitMeta.label} card (or any if void)`
                  : "Tap any card to play"
                : userPlayer.status === "SAFE"
                  ? "You are Safe! Bots are finishing the match."
                  : "Wait for your turn"}
            </span>
          </div>

          {userHand.length === 0 ? (
            <div className="rounded-xl bg-[#071f15] py-3 text-center text-xs font-bold text-emerald-300">
              Your hand is empty — you are SAFE!
            </div>
          ) : (
            <div className="flex flex-wrap justify-center gap-1.5 pt-1">
              {userHand.map((cardId) => {
                const isLegal = isUserTurn && legalMovesSet.has(cardId);
                const isSuggested = isLegal && suggestedCardId === cardId;
                return (
                  <PlayingCard
                    key={cardId}
                    cardId={cardId}
                    size="md"
                    highlighted={isLegal}
                    disabled={isUserTurn ? !isLegal : false}
                    dimmed={!isUserTurn}
                    badge={isSuggested ? "AI" : undefined}
                    onClick={
                      isLegal ? () => onPlayUserCard(cardId) : undefined
                    }
                  />
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
