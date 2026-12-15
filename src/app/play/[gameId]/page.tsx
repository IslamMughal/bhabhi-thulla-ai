"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { BotTable } from "@/components/table/BotTable";
import {
  GameFeedbackOverlay,
  TableFeedbackEvent,
} from "@/components/table/GameFeedbackOverlay";
import { StrategyPanel } from "@/components/recommendations/StrategyPanel";
import { dispatchGameAction } from "@/features/game/game-engine";
import { getPlayerKnownCards } from "@/features/game/card-ledger";
import { sortCardsBySuitAndRank } from "@/features/game/deck";
import {
  chooseBotCard,
  createShuffledBotGame,
  decideBotTransferResponse,
} from "@/features/bots/bot-ai";
import { canPerformVoluntaryTransfer } from "@/features/game/hand-transfer";
import { getLegalMovesForPlayer } from "@/features/strategy/unseen-cards";
import { generateMoveRecommendation } from "@/features/strategy/recommend-move";
import {
  getAppSettings,
  getGameById,
  saveGameState,
} from "@/lib/db/bhabhi-db";
import {
  playButtonTap,
  playCardSnap,
  playGameOverFanfare,
  playSafeFanfare,
  playThullaAlert,
  playTurnChime,
  playWasteSweep,
} from "@/lib/audio/sound-effects";
import { CardId, GameState } from "@/types/game";
import {
  ArrowRight,
  Handshake,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";

export default function PlayBotGamePage() {
  const params = useParams<{ gameId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const gameId = params.gameId;

  const [state, setState] = useState<GameState | null>(null);
  const [loading, setLoading] = useState(true);
  const [showHints, setShowHints] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [dealingCount, setDealingCount] = useState<number>(
    searchParams.get("deal") === "1" ? 0 : 52
  );
  const [showTransferDrawer, setShowTransferDrawer] = useState(false);
  const [transferTargetId, setTransferTargetId] = useState("");
  const [feedbackEvent, setFeedbackEvent] = useState<TableFeedbackEvent | null>(
    null
  );
  const botTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerFeedback = useCallback(
    (kind: TableFeedbackEvent["kind"], title: string, subtitle?: string) => {
      const id = `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setFeedbackEvent({ id, kind, title, subtitle });
      setTimeout(() => {
        setFeedbackEvent((curr) => (curr?.id === id ? null : curr));
      }, 1450);
    },
    []
  );

  useEffect(() => {
    Promise.all([getGameById(gameId), getAppSettings()]).then(
      ([game, settings]) => {
        if (game) {
          setState(game);
        }
        setShowHints(settings.showStrategyHints);
        setLoading(false);
      }
    );
  }, [gameId]);

  // Realistic 52-card dealing animation when ?deal=1 is present
  useEffect(() => {
    if (loading || !state || dealingCount >= 52) return;
    const interval = setInterval(() => {
      setDealingCount((prev) => {
        const next = Math.min(52, prev + 4);
        if (next % 8 === 0) playCardSnap();
        return next;
      });
    }, 65);
    return () => clearInterval(interval);
  }, [loading, state, dealingCount]);

  const persistState = useCallback(async (nextState: GameState) => {
    setState(nextState);
    await saveGameState(nextState);
  }, []);

  const userPlayer = useMemo(
    () => state?.players.find((p) => p.isUser) ?? null,
    [state]
  );

  const userHand = useMemo(() => {
    if (!state || !userPlayer) return [];
    return sortCardsBySuitAndRank(getPlayerKnownCards(state, userPlayer.id));
  }, [state, userPlayer]);

  const legalMovesSet = useMemo(() => {
    if (!state || !userPlayer) return new Set<CardId>();
    if (
      state.phase !== "PLAYING_ROUND" ||
      state.currentTurnPlayerId !== userPlayer.id
    ) {
      return new Set<CardId>();
    }
    return new Set(getLegalMovesForPlayer(state, userPlayer.id));
  }, [state, userPlayer]);

  const recommendation = useMemo(() => {
    if (!state || !userPlayer || !showHints) return null;
    if (
      state.phase !== "PLAYING_ROUND" ||
      state.currentTurnPlayerId !== userPlayer.id
    ) {
      return null;
    }
    return generateMoveRecommendation(state, userPlayer.id);
  }, [state, userPlayer, showHints]);

  const applyPlayAndAnnounce = useCallback(
    async (curr: GameState, playerId: string, cardId: CardId) => {
      if (!curr.currentRound) return;
      const next = dispatchGameAction(curr, {
        type: "CARD_PLAYED",
        roundNumber: curr.currentRound.roundNumber,
        playerId,
        cardId,
      });

      await persistState(next);

      if (next.phase === "GAME_OVER") {
        const bhabhiName =
          next.players.find((p) => p.id === next.bhabhiPlayerId)
            ?.displayNameSnapshot ?? "Player";
        playGameOverFanfare();
        triggerFeedback("GAME_OVER", "Game Over!", `${bhabhiName} is Bhabhi`);
      } else if (next.phase === "THULLA_CONFIRMATION") {
        const thullaPlayer =
          next.players.find((p) => p.id === playerId)?.displayNameSnapshot ??
          "Player";
        playThullaAlert();
        triggerFeedback(
          "THULLA",
          "THULLA!",
          `${thullaPlayer} played off-suit`
        );
      } else if (
        curr.phase === "PLAYING_ROUND" &&
        next.phase === "PRE_ROUND"
      ) {
        if (next.safeOrderIds.length > curr.safeOrderIds.length) {
          const safeName =
            next.players.find(
              (p) => p.id === next.safeOrderIds[next.safeOrderIds.length - 1]
            )?.displayNameSnapshot ?? "Player";
          playSafeFanfare();
          triggerFeedback("SAFE", `${safeName} is SAFE!`, "Pile cleared to waste");
        } else {
          playWasteSweep();
          triggerFeedback("WASTE", "Round Cleared", "Cards moved to waste");
        }
      } else {
        playCardSnap();
      }
    },
    [persistState, triggerFeedback]
  );

  // Automated Bot Turn, Auto-Thulla Confirmation, and Auto-Next Round Loop
  useEffect(() => {
    if (loading || !state || dealingCount < 52) return;
    if (state.phase === "GAME_OVER") return;

    if (botTimerRef.current) {
      clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }

    const delayMs = state.botConfig?.delayMs ?? 700;

    // 1. Auto-resolve Thulla confirmation in Play vs Bots mode after a brief visual beat
    if (
      state.phase === "THULLA_CONFIRMATION" &&
      state.currentRound?.pendingThulla
    ) {
      const pending = state.currentRound.pendingThulla;
      const roundNum = state.currentRound.roundNumber;
      botTimerRef.current = setTimeout(async () => {
        const next = dispatchGameAction(state, {
          type: "THULLA_CONFIRMED",
          roundNumber: roundNum,
          thullaPlayerId: pending.thullaPlayerId,
          recipientId: pending.suggestedRecipientId,
          thullaCardId: pending.thullaCardId,
          tableCardIds: pending.pileCardIds,
        });
        await persistState(next);
        const recName =
          next.players.find((p) => p.id === pending.suggestedRecipientId)
            ?.displayNameSnapshot ?? "Player";
        if (next.phase === "GAME_OVER") {
          playGameOverFanfare();
          triggerFeedback("GAME_OVER", "Game Over!", "Final Bhabhi decided");
        } else {
          triggerFeedback(
            "THULLA",
            `${recName} picked up ${pending.pileCardIds.length} cards`,
            `${recName} starts next round`
          );
        }
      }, Math.max(700, delayMs));
      return () => {
        if (botTimerRef.current) clearTimeout(botTimerRef.current);
      };
    }

    // 2. Auto-advance from PRE_ROUND if enabled (and transfer drawer closed)
    if (
      state.phase === "PRE_ROUND" &&
      autoAdvance &&
      !showTransferDrawer &&
      state.nextRoundStarterId
    ) {
      const starterId = state.nextRoundStarterId;
      const nextRoundNumber = state.roundHistory.length + 1;
      botTimerRef.current = setTimeout(async () => {
        const next = dispatchGameAction(state, {
          type: "ROUND_STARTED",
          roundNumber: nextRoundNumber,
          starterId,
          isFirstRound: false,
        });
        await persistState(next);
        playTurnChime();
      }, 950);
      return () => {
        if (botTimerRef.current) clearTimeout(botTimerRef.current);
      };
    }

    // 3. Bot plays on its turn
    if (state.phase === "PLAYING_ROUND" && state.currentTurnPlayerId) {
      const activePlayer = state.players.find(
        (p) => p.id === state.currentTurnPlayerId
      );
      if (activePlayer && !activePlayer.isUser) {
        botTimerRef.current = setTimeout(async () => {
          const cardId = chooseBotCard(state, activePlayer.id);
          await applyPlayAndAnnounce(state, activePlayer.id, cardId);
        }, delayMs);
      }
    }

    return () => {
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
    };
  }, [
    loading,
    state,
    dealingCount,
    autoAdvance,
    showTransferDrawer,
    applyPlayAndAnnounce,
    persistState,
    triggerFeedback,
  ]);

  const handlePlayUserCard = async (cardId: CardId) => {
    if (!state || !userPlayer) return;
    if (
      state.phase !== "PLAYING_ROUND" ||
      state.currentTurnPlayerId !== userPlayer.id
    ) {
      return;
    }
    await applyPlayAndAnnounce(state, userPlayer.id, cardId);
  };

  const handleStartNextRoundManual = async () => {
    if (!state || state.phase !== "PRE_ROUND" || !state.nextRoundStarterId)
      return;
    const next = dispatchGameAction(state, {
      type: "ROUND_STARTED",
      roundNumber: state.roundHistory.length + 1,
      starterId: state.nextRoundStarterId,
      isFirstRound: false,
    });
    await persistState(next);
    playTurnChime();
  };

  const handleRequestTransfer = async () => {
    if (!state || !userPlayer || !transferTargetId) return;
    const check = canPerformVoluntaryTransfer(
      state,
      userPlayer.id,
      transferTargetId
    );
    if (!check.allowed) {
      triggerFeedback("TRANSFER", "Transfer Blocked", check.reason);
      return;
    }

    const accepted = decideBotTransferResponse(state, transferTargetId);
    const botName =
      state.players.find((p) => p.id === transferTargetId)
        ?.displayNameSnapshot ?? "Bot";

    const next = dispatchGameAction(state, {
      type: accepted ? "TRANSFER_ACCEPTED" : "TRANSFER_REJECTED",
      requesterId: userPlayer.id,
      giverId: transferTargetId,
    });
    setShowTransferDrawer(false);
    await persistState(next);

    if (accepted) {
      if (next.phase === "GAME_OVER") {
        playGameOverFanfare();
        triggerFeedback("GAME_OVER", "Game Over!", `${botName} went safe`);
      } else {
        playSafeFanfare();
        triggerFeedback(
          "TRANSFER",
          `${botName} Accepted!`,
          `${botName} is SAFE — you took their cards`
        );
      }
    } else {
      playButtonTap();
      triggerFeedback(
        "TRANSFER",
        `${botName} Rejected`,
        "No cards were transferred"
      );
    }
  };

  const handleRematch = async () => {
    if (!state) return;
    playTurnChime();
    const newId = `bot-${Date.now()}`;
    const fresh = createShuffledBotGame({
      gameId: newId,
      playerCount: state.players.length,
      userDisplayName: userPlayer?.displayNameSnapshot || "You",
      difficulty: state.botConfig?.difficulty ?? "SMART",
      delayMs: state.botConfig?.delayMs ?? 700,
      rulesConfig: state.rulesConfig,
    });
    await saveGameState(fresh);
    router.push(`/play/${newId}?deal=1`);
  };

  if (loading) {
    return (
      <AppShell title="Solo vs Bots" hideBottomNav>
        <div className="py-12 text-center text-sm text-emerald-200/80">
          Loading match...
        </div>
      </AppShell>
    );
  }

  if (!state || !userPlayer) {
    return (
      <AppShell title="Match Not Found">
        <div className="rounded-2xl border border-emerald-800 bg-[#0b2e1f] p-6 text-center space-y-3">
          <p className="text-sm text-emerald-100">
            This bot match could not be found.
          </p>
          <Link
            href="/play"
            className="inline-block rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950"
          >
            New Bot Match
          </Link>
        </div>
      </AppShell>
    );
  }

  const activeBots = state.players.filter(
    (p) => !p.isUser && p.status === "ACTIVE"
  );

  return (
    <AppShell
      title="Play vs Bots"
      subtitle={`${state.players.length} players • ${
        state.botConfig?.difficulty === "CASUAL" ? "Casual" : "Smart AI"
      }`}
      hideBottomNav
      rightAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              playButtonTap();
              setShowHints((v) => !v);
            }}
            className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
              showHints
                ? "border-amber-400/50 bg-amber-400/15 text-amber-200"
                : "border-emerald-800 bg-[#071f15] text-emerald-200/70"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 inline mr-1" />
            Hint
          </button>
          <Link
            href="/play"
            className="rounded-xl border border-emerald-700 bg-[#071f15] px-2.5 py-1.5 text-[11px] font-bold text-emerald-100"
          >
            Setup
          </Link>
        </div>
      }
    >
      <GameFeedbackOverlay event={feedbackEvent} />

      {/* Dealing Overlay */}
      {dealingCount < 52 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl border border-amber-400/40 bg-[#0b2e1f] p-6 text-center space-y-4 shadow-2xl">
            <div className="mx-auto flex justify-center gap-1">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  style={{ transform: `rotate(${(i - 1.5) * 8}deg)` }}
                  className="inline-block h-12 w-8 rounded-lg border border-amber-200/70 card-back-pattern shadow-md animate-pulse"
                />
              ))}
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white">
                Shuffling &amp; Dealing Deck...
              </h2>
              <p className="text-xs text-emerald-200/80 mt-1">
                {dealingCount} / 52 cards dealt around the table
              </p>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#071f15]">
              <div
                style={{ width: `${(dealingCount / 52) * 100}%` }}
                className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-75"
              />
            </div>
            <button
              type="button"
              onClick={() => setDealingCount(52)}
              className="text-xs font-semibold text-amber-300 underline"
            >
              Skip Animation
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3.5">
        <BotTable
          state={state}
          userPlayer={userPlayer}
          userHand={userHand}
          legalMovesSet={legalMovesSet}
          suggestedCardId={recommendation?.suggestedCardId ?? null}
          onPlayUserCard={handlePlayUserCard}
        />

        {/* Pre-Round Controls (Auto-advance toggle + Voluntary Transfer) */}
        {state.phase === "PRE_ROUND" && (
          <div className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/90 p-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-emerald-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoAdvance}
                  onChange={(e) => setAutoAdvance(e.target.checked)}
                  className="h-4 w-4 accent-amber-400"
                />
                <span>Auto-start next round</span>
              </label>
              <div className="flex gap-2">
                {userPlayer.status === "ACTIVE" && activeBots.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setAutoAdvance(false);
                      setTransferTargetId(activeBots[0].id);
                      setShowTransferDrawer(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-600 bg-[#071f15] px-3 py-1.5 text-[11px] font-bold text-emerald-100"
                  >
                    <Handshake className="h-3.5 w-3.5 text-amber-300" />
                    Transfer
                  </button>
                )}
                {!autoAdvance && (
                  <button
                    type="button"
                    onClick={handleStartNextRoundManual}
                    className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3 py-1.5 text-[11px] font-extrabold text-slate-950"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Next Round
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Optional Advisory Strategy Panel on User Turn */}
        {recommendation && (
          <StrategyPanel
            recommendation={recommendation}
            onSelectSuggestedCard={(cardId) => {
              if (legalMovesSet.has(cardId)) {
                handlePlayUserCard(cardId);
              }
            }}
          />
        )}

        {/* Game Over Podium */}
        {state.phase === "GAME_OVER" && (
          <section className="rounded-3xl border border-amber-400/50 bg-[#0b2e1f] p-5 space-y-4 shadow-xl">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-amber-400/20 p-3 text-amber-300">
                <Trophy className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  {state.bhabhiPlayerId === userPlayer.id
                    ? "You Got Bhabhi!"
                    : "You Escaped Safe!"}
                </h2>
                <p className="text-xs text-emerald-200/80">
                  {state.roundHistory.length} rounds • Match saved to History
                  &amp; Statistics
                </p>
              </div>
            </div>

            {state.bhabhiPlayerId && (
              <div className="rounded-2xl border border-rose-400/50 bg-rose-500/15 p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-rose-200">
                    Final Bhabhi
                  </div>
                  <div className="text-base font-extrabold text-white">
                    {
                      state.players.find((p) => p.id === state.bhabhiPlayerId)
                        ?.displayNameSnapshot
                    }
                  </div>
                </div>
                <div className="text-xs font-bold text-rose-200">
                  {
                    state.players.find((p) => p.id === state.bhabhiPlayerId)
                      ?.currentCardCount
                  }{" "}
                  cards left
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              {state.safeOrderIds.map((pid, idx) => {
                const p = state.players.find((x) => x.id === pid);
                const stats = state.playerStats[pid];
                if (!p) return null;
                return (
                  <div
                    key={pid}
                    className="flex items-center justify-between rounded-xl border border-emerald-800 bg-[#071f15]/80 px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-emerald-200">
                      #{idx + 1} Safe — {p.displayNameSnapshot}
                    </span>
                    <span className="text-[11px] text-emerald-200/75">
                      Thullas given: {stats?.thullaGiven ?? 0} • caught:{" "}
                      {stats?.thullaReceived ?? 0}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={handleRematch}
                className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 py-3 text-sm font-extrabold text-slate-950 shadow-[0_3px_0_#b45309]"
              >
                <RotateCcw className="h-4 w-4" />
                Play Again
              </button>
              <Link
                href="/statistics"
                className="flex-1 flex items-center justify-center gap-1.5 rounded-2xl border border-emerald-600 bg-[#071f15] py-3 text-xs font-bold text-emerald-100"
              >
                View Stats
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>
        )}
      </div>

      {/* Voluntary Transfer Modal against Bots */}
      {showTransferDrawer && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3">
          <div className="w-full max-w-md rounded-2xl border border-emerald-600/50 bg-[#0b2e1f] p-4 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Handshake className="h-5 w-5 text-amber-300" />
                <h2 className="text-base font-bold text-white">
                  Request Voluntary Transfer
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowTransferDrawer(false)}
                className="rounded-lg p-1.5 text-emerald-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-emerald-100/80">
              Ask an active bot to give you all of their remaining cards. If the
              bot accepts, you take their cards and that bot becomes Safe.
            </p>

            <div className="grid grid-cols-2 gap-2">
              {activeBots.map((bot) => (
                <button
                  key={bot.id}
                  type="button"
                  onClick={() => setTransferTargetId(bot.id)}
                  className={`rounded-xl border px-3 py-2 text-left text-xs font-bold ${
                    transferTargetId === bot.id
                      ? "border-amber-400 bg-amber-400/20 text-amber-100"
                      : "border-emerald-800 bg-[#071f15] text-emerald-100/80"
                  }`}
                >
                  🤖 {bot.displayNameSnapshot} ({bot.currentCardCount})
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowTransferDrawer(false)}
                className="flex-1 rounded-xl border border-emerald-700 bg-[#071f15] py-2.5 text-xs font-bold text-emerald-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!transferTargetId}
                onClick={handleRequestTransfer}
                className="flex-1 rounded-xl bg-amber-400 py-2.5 text-xs font-extrabold text-slate-950 disabled:opacity-40"
              >
                Send Request
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
