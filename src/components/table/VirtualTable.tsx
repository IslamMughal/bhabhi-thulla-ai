"use client";

import { GamePlayer, GameState, Suit } from "@/types/game";
import { getSuitMeta } from "@/features/game/deck";
import { getPlayerKnownCards } from "@/features/game/card-ledger";
import { getOrderedPlayersBySeat } from "@/features/game/turn-order";
import { PlayingCard } from "@/components/cards/PlayingCard";
import { ArrowRightLeft, Layers, RotateCw, RotateCcw } from "lucide-react";

interface VirtualTableProps {
  state: GameState;
  onTapPlayer: (player: GamePlayer) => void;
}

export function VirtualTable({ state, onTapPlayer }: VirtualTableProps) {
  const ordered = getOrderedPlayersBySeat(state.players);
  const userIdx = ordered.findIndex((p) => p.isUser);
  // Rotate so the user (if present) sits at index 0 (bottom center), keeping relative ring order
  const ringPlayers =
    userIdx > 0
      ? [...ordered.slice(userIdx), ...ordered.slice(0, userIdx)]
      : ordered;

  const round = state.currentRound;
  const leadSuitMeta = round?.leadSuit ? getSuitMeta(round.leadSuit) : null;
  const starterId = round?.starterPlayerId ?? state.nextRoundStarterId;

  // Split opponents around top/sides while keeping user at bottom
  const bottomPlayer = ringPlayers[0];
  const otherPlayers = ringPlayers.slice(1);

  return (
    <div className="felt-radial rounded-3xl border border-amber-400/25 p-3 sm:p-4 shadow-xl space-y-3">
      {/* Top status bar inside felt */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-1 text-emerald-100">
          {state.rulesConfig.turnDirection === "RIGHT_TO_LEFT" ? (
            <RotateCcw className="h-3.5 w-3.5 text-amber-300" />
          ) : (
            <RotateCw className="h-3.5 w-3.5 text-amber-300" />
          )}
          <span className="font-medium">
            {state.rulesConfig.turnDirection === "RIGHT_TO_LEFT"
              ? "Right-to-Left"
              : "Left-to-Right"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-1 text-emerald-100">
            <Layers className="h-3.5 w-3.5 text-emerald-300" />
            Waste: <strong className="text-white">{state.wastePile.length}</strong>
          </span>
          <span className="rounded-full bg-black/30 px-2.5 py-1 text-emerald-100">
            Completed Rounds:{" "}
            <strong className="text-white">{state.roundHistory.length}</strong>
          </span>
        </div>
      </div>

      {/* Opponents grid around top/sides */}
      <div
        className={`grid gap-2 ${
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

      {/* Center Table Pile */}
      <div className="rounded-2xl border border-amber-300/20 bg-black/25 px-3 py-3.5 text-center space-y-2.5">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {round ? (
            <>
              <span className="rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-bold text-emerald-100">
                Round {round.roundNumber}
                {round.isFirstRound ? " • Ace of Spades Grace" : ""}
              </span>
              {leadSuitMeta ? (
                <span className="rounded-full bg-amber-400/20 border border-amber-400/40 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                  Required: {leadSuitMeta.symbol} {leadSuitMeta.label}
                </span>
              ) : (
                <span className="rounded-full bg-slate-700/50 px-2.5 py-0.5 text-[11px] text-slate-200">
                  Awaiting lead card
                </span>
              )}
            </>
          ) : state.phase === "PRE_ROUND" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-400/40 px-3 py-1 text-xs font-bold text-amber-200">
              <ArrowRightLeft className="h-3.5 w-3.5" />
              Pre-Round Window • Next Starter:{" "}
              {state.players.find((p) => p.id === state.nextRoundStarterId)
                ?.displayNameSnapshot ?? "—"}
            </span>
          ) : (
            <span className="rounded-full bg-rose-500/25 border border-rose-400/40 px-3 py-1 text-xs font-bold text-rose-200">
              Game Complete
            </span>
          )}
        </div>

        {round && round.plays.length > 0 ? (
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {round.plays.map((play) => {
              const p = state.players.find((x) => x.id === play.playerId);
              return (
                <div
                  key={play.eventId}
                  className="flex flex-col items-center gap-1"
                >
                  <PlayingCard cardId={play.cardId} size="sm" />
                  <span className="text-[10px] font-medium text-emerald-100/90 max-w-[64px] truncate">
                    {p?.displayNameSnapshot}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-emerald-200/65 py-1">
            {round
              ? `Tap ${
                  state.players.find((p) => p.id === state.currentTurnPlayerId)
                    ?.displayNameSnapshot ?? "active player"
                } to record the next card.`
              : state.phase === "PRE_ROUND"
                ? "Start the next round or record a voluntary transfer."
                : "Review final Bhabhi results below."}
          </p>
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
      className={`w-full text-left rounded-2xl border p-2.5 transition-all ${
        isCurrentTurn
          ? "border-amber-400 bg-amber-400/15 ring-2 ring-amber-400/60 shadow-lg active:scale-[0.99]"
          : player.status === "SAFE"
            ? "border-emerald-700/40 bg-emerald-950/40 opacity-65"
            : player.status === "BHABHI"
              ? "border-rose-400/70 bg-rose-950/50"
              : "border-emerald-700/60 bg-[#082419]/80 opacity-90"
      } ${isBottomHero ? "flex items-center justify-between gap-3" : "space-y-1.5"}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
            isCurrentTurn
              ? "bg-amber-400 text-slate-950"
              : player.status === "SAFE"
                ? "bg-emerald-700/60 text-emerald-200"
                : player.status === "BHABHI"
                  ? "bg-rose-500 text-white"
                  : "bg-emerald-800 text-amber-200"
          }`}
        >
          {player.avatarSnapshot || player.displayNameSnapshot[0]}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-white truncate">
              {player.displayNameSnapshot}
            </span>
            {player.isUser && (
              <span className="rounded bg-sky-500/25 px-1.5 py-0.5 text-[9px] font-bold uppercase text-sky-200">
                You
              </span>
            )}
          </div>
          <div className="text-[11px] text-emerald-200/80">
            {player.status === "SAFE" ? (
              <span className="text-emerald-300 font-semibold">
                Safe #{player.safeOrder}
              </span>
            ) : player.status === "BHABHI" ? (
              <span className="text-rose-300 font-bold">BHABHI</span>
            ) : (
              <>
                <strong className="text-white">{player.currentCardCount}</strong>{" "}
                cards
                {!player.isUser && knownCards.length > 0 && (
                  <span className="text-amber-200/80">
                    {" "}
                    ({knownCards.length} known)
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        {isCurrentTurn && (
          <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[9px] font-extrabold uppercase text-slate-950">
            Tap Turn
          </span>
        )}
        {isStarter && player.status === "ACTIVE" && (
          <span className="rounded-full bg-emerald-500/25 border border-emerald-400/40 px-2 py-0.5 text-[9px] font-bold uppercase text-emerald-200">
            Starter
          </span>
        )}
        {inferredVoids.map((suit) => (
          <span
            key={suit}
            title={`Inferred void in ${suit}`}
            className="rounded-full bg-rose-500/20 border border-rose-400/30 px-1.5 py-0.5 text-[9px] font-semibold text-rose-200"
          >
            No {getSuitMeta(suit).symbol}
          </span>
        ))}
      </div>
    </button>
  );
}
