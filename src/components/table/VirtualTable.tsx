"use client";

import { GamePlayer, GameState, Suit } from "@/types/game";
import { getSuitMeta } from "@/features/game/deck";
import { getPlayerKnownCards } from "@/features/game/card-ledger";
import { getOrderedPlayersBySeat } from "@/features/game/turn-order";
import {
  MiniCardBackFan,
  PlayingCard,
} from "@/components/cards/PlayingCard";
import {
  ArrowRightLeft,
  Crown,
  Flame,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  Skull,
} from "lucide-react";

interface VirtualTableProps {
  state: GameState;
  onTapPlayer: (player: GamePlayer) => void;
}

export function VirtualTable({ state, onTapPlayer }: VirtualTableProps) {
  const ordered = getOrderedPlayersBySeat(state.players);
  const userIdx = ordered.findIndex((p) => p.isUser);
  const ringPlayers =
    userIdx > 0
      ? [...ordered.slice(userIdx), ...ordered.slice(0, userIdx)]
      : ordered;

  const round = state.currentRound;
  const leadSuitMeta = round?.leadSuit ? getSuitMeta(round.leadSuit) : null;
  const starterId = round?.starterPlayerId ?? state.nextRoundStarterId;

  const bottomPlayer = ringPlayers[0];
  const otherPlayers = ringPlayers.slice(1);

  const isThullaPending = state.phase === "THULLA_CONFIRMATION";
  const wasteLayers = Math.min(4, Math.ceil(state.wastePile.length / 8));

  return (
    <div
      className={`felt-table-rail rounded-[28px] p-2 sm:p-2.5 transition-transform ${
        isThullaPending ? "animate-thulla-shake" : ""
      }`}
    >
      <div className="felt-radial relative overflow-hidden rounded-[22px] border-2 border-amber-300/35 p-3 sm:p-4 space-y-3">
        {/* Subtle decorative corner suit watermarks */}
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
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 left-3 text-xl text-rose-300/10 select-none"
        >
          ♦
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 right-3 text-xl text-amber-200/10 select-none"
        >
          ♣
        </div>

        {/* Top Felt HUD: Direction, Round Counter & Physical Waste Deck Stack */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 rounded-full border border-amber-300/20 bg-black/35 px-2.5 py-1 text-emerald-100">
            {state.rulesConfig.turnDirection === "RIGHT_TO_LEFT" ? (
              <RotateCcw className="h-3.5 w-3.5 text-amber-300" />
            ) : (
              <RotateCw className="h-3.5 w-3.5 text-amber-300" />
            )}
            <span className="font-semibold text-[11px]">
              {state.rulesConfig.turnDirection === "RIGHT_TO_LEFT"
                ? "Right-to-Left"
                : "Left-to-Right"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Layered Waste Deck Stack */}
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
              Rounds:{" "}
              <strong className="text-white">{state.roundHistory.length}</strong>
            </span>
          </div>
        </div>

        {/* Opponents Seated Around the Felt */}
        <div
          className={`relative z-10 grid gap-2 ${
            otherPlayers.length <= 2
              ? "grid-cols-2"
              : otherPlayers.length === 3
                ? "grid-cols-3"
                : "grid-cols-2 sm:grid-cols-4"
          }`}
        >
          {otherPlayers.map((player) => (
            <PlayerSeatCard
              key={player.id}
              state={state}
              player={player}
              isCurrentTurn={state.currentTurnPlayerId === player.id}
              isStarter={starterId === player.id}
              onTap={() => onTapPlayer(player)}
            />
          ))}
        </div>

        {/* Center Felt Pot / Played Pile */}
        <div className="relative z-10 rounded-3xl border border-amber-300/25 bg-black/30 px-3 py-4 text-center shadow-inner space-y-3">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {round ? (
              <>
                <span className="rounded-full bg-emerald-500/20 border border-emerald-400/35 px-3 py-0.5 text-[11px] font-bold text-emerald-100">
                  Round {round.roundNumber}
                  {round.isFirstRound ? " • Ace of Spades Grace" : ""}
                </span>
                {leadSuitMeta ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-300/50 px-3 py-0.5 text-[11px] font-extrabold text-amber-200 shadow-sm">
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
                Pre-Round • Starter:{" "}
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
                const fanAngle =
                  (idx - (round.plays.length - 1) / 2) * 3.5;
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
            <div className="flex flex-col items-center justify-center min-h-[68px] text-xs text-emerald-200/70">
              {round ? (
                <span>
                  Tap{" "}
                  <strong className="text-amber-300">
                    {state.players.find(
                      (p) => p.id === state.currentTurnPlayerId
                    )?.displayNameSnapshot ?? "active player"}
                  </strong>{" "}
                  to deal their card onto the felt
                </span>
              ) : state.phase === "PRE_ROUND" ? (
                <span>
                  Start the next round or record a voluntary hand transfer below.
                </span>
              ) : (
                <span>Review final standings and Bhabhi summary below.</span>
              )}
            </div>
          )}
        </div>

        {/* Bottom User Seat */}
        {bottomPlayer && (
          <PlayerSeatCard
            state={state}
            player={bottomPlayer}
            isCurrentTurn={state.currentTurnPlayerId === bottomPlayer.id}
            isStarter={starterId === bottomPlayer.id}
            onTap={() => onTapPlayer(bottomPlayer)}
            isBottomHero
          />
        )}
      </div>
    </div>
  );
}

function PlayerSeatCard({
  state,
  player,
  isCurrentTurn,
  isStarter,
  onTap,
  isBottomHero = false,
}: {
  state: GameState;
  player: GamePlayer;
  isCurrentTurn: boolean;
  isStarter: boolean;
  onTap: () => void;
  isBottomHero?: boolean;
}) {
  const knownCards = getPlayerKnownCards(state, player.id);
  const voidsMap = state.inferredSuitVoid[player.id] ?? {};
  const inferredVoids = (Object.keys(voidsMap) as Suit[]).filter(
    (s) => voidsMap[s]
  );

  const isDisabled =
    player.status !== "ACTIVE" ||
    state.phase !== "PLAYING_ROUND" ||
    !isCurrentTurn;

  return (
    <button
      type="button"
      onClick={onTap}
      disabled={isDisabled}
      className={`w-full text-left rounded-2xl border p-2.5 transition-all duration-150 ${
        isCurrentTurn
          ? "animate-turn-pulse border-amber-300 bg-gradient-to-br from-amber-400/20 to-emerald-900/90 ring-2 ring-amber-400/70 shadow-lg active:scale-[0.98]"
          : player.status === "SAFE"
            ? "border-emerald-500/35 bg-emerald-950/55 opacity-75"
            : player.status === "BHABHI"
              ? "border-rose-400 bg-gradient-to-br from-rose-950/90 to-rose-900/70 shadow-lg"
              : "border-emerald-700/60 bg-[#072116]/85 opacity-95"
      } ${isBottomHero ? "flex items-center justify-between gap-3" : "space-y-1.5"}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-black shadow-md ${
            isCurrentTurn
              ? "bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 ring-2 ring-amber-200"
              : player.status === "SAFE"
                ? "bg-emerald-600/70 text-emerald-100"
                : player.status === "BHABHI"
                  ? "bg-rose-500 text-white ring-2 ring-rose-300"
                  : "bg-gradient-to-br from-emerald-700 to-emerald-900 text-amber-200 border border-amber-300/25"
          }`}
        >
          {player.avatarSnapshot || player.displayNameSnapshot[0]}
          {isStarter && player.status === "ACTIVE" && (
            <span
              title="Round Starter"
              className="absolute -top-1.5 -right-1 rounded-full bg-amber-400 p-0.5 text-slate-950 shadow"
            >
              <Crown className="h-2.5 w-2.5" />
            </span>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-extrabold text-white truncate">
              {player.displayNameSnapshot}
            </span>
            {player.isUser && (
              <span className="rounded bg-sky-500/25 border border-sky-400/30 px-1.5 py-0.5 text-[9px] font-bold uppercase text-sky-200">
                You
              </span>
            )}
          </div>

          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-emerald-200/85">
            {player.status === "SAFE" ? (
              <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                <ShieldCheck className="h-3.5 w-3.5" />
                Safe #{player.safeOrder}
              </span>
            ) : player.status === "BHABHI" ? (
              <span className="inline-flex items-center gap-1 text-rose-300 font-extrabold">
                <Flame className="h-3.5 w-3.5" />
                BHABHI
              </span>
            ) : (
              <>
                {!player.isUser && (
                  <MiniCardBackFan count={player.currentCardCount} />
                )}
                <span>
                  <strong className="text-white">
                    {player.currentCardCount}
                  </strong>{" "}
                  cards
                  {!player.isUser && knownCards.length > 0 && (
                    <span className="text-amber-300/90">
                      {" "}
                      ({knownCards.length} known)
                    </span>
                  )}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        {isCurrentTurn && (
          <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-slate-950 shadow">
            Your Tap
          </span>
        )}
        {inferredVoids.map((suit) => (
          <span
            key={suit}
            title={`Inferred void in ${suit}`}
            className="rounded-full bg-rose-500/20 border border-rose-400/35 px-1.5 py-0.5 text-[9px] font-bold text-rose-200"
          >
            No {getSuitMeta(suit).symbol}
          </span>
        ))}
      </div>
    </button>
  );
}
