"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { VirtualTable } from "@/components/table/VirtualTable";
import { MoveEntrySheet } from "@/components/table/MoveEntrySheet";
import { ThullaModal } from "@/components/table/ThullaModal";
import { TransferModal } from "@/components/table/TransferModal";
import { MoveCorrectionModal } from "@/components/table/MoveCorrectionModal";
import { StrategyPanel } from "@/components/recommendations/StrategyPanel";
import { PlayingCard } from "@/components/cards/PlayingCard";
import {
  GameFeedbackOverlay,
  TableFeedbackEvent,
} from "@/components/table/GameFeedbackOverlay";
import {
  playButtonTap,
  playCardSnap,
  playGameOverFanfare,
  playSafeFanfare,
  playThullaAlert,
  playTurnChime,
  playWasteSweep,
} from "@/lib/audio/sound-effects";
import {
  correctMoveInGame,
  dispatchGameAction,
  undoLastGameAction,
} from "@/features/game/game-engine";
import {
  getPlayerKnownCards,
  validateLedgerInvariants,
} from "@/features/game/card-ledger";
import { sortCardsBySuitAndRank } from "@/features/game/deck";
import { generateMoveRecommendation } from "@/features/strategy/recommend-move";
import { buildFriendProfilesFromGames } from "@/features/strategy/opponent-profile";
import {
  getAppSettings,
  getGameById,
  listFriends,
  listGames,
  saveGameState,
} from "@/lib/db/bhabhi-db";
import { CardId, GamePlayer, GameState } from "@/types/game";
import {
  CheckCircle2,
  Edit3,
  Handshake,
  Play,
  ShieldAlert,
  Sparkles,
  Trophy,
  Undo2,
  AlertTriangle,
} from "lucide-react";

export default function LiveGamePage() {
  const params = useParams<{ gameId: string }>();
  const router = useRouter();
  const gameId = params.gameId;

  const [state, setState] = useState<GameState | null>(null);
  const [loading, setLoading] = useState(true);
  const [showStrategy, setShowStrategy] = useState(true);
  const [friendProfiles, setFriendProfiles] = useState<
    ReturnType<typeof buildFriendProfilesFromGames>
  >([]);

  const [activePickerPlayer, setActivePickerPlayer] =
    useState<GamePlayer | null>(null);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [feedbackEvent, setFeedbackEvent] = useState<TableFeedbackEvent | null>(
    null
  );
  const [notesDraft, setNotesDraft] = useState("");
  const [notesSaved, setNotesSaved] = useState(false);

  const triggerFeedback = useCallback(
    (
      kind: TableFeedbackEvent["kind"],
      title: string,
      subtitle?: string
    ) => {
      const id = `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setFeedbackEvent({ id, kind, title, subtitle });
      setTimeout(() => {
        setFeedbackEvent((curr) => (curr?.id === id ? null : curr));
      }, 1550);
    },
    []
  );

  useEffect(() => {
    Promise.all([
      getGameById(gameId),
      getAppSettings(),
      listFriends(),
      listGames(),
    ]).then(([game, settings, friends, allGames]) => {
      if (game) {
        setState(game);
        setNotesDraft(game.notes || "");
      }
      setShowStrategy(settings.showStrategyHints);
      setFriendProfiles(buildFriendProfilesFromGames(friends, allGames));
      setLoading(false);
    });
  }, [gameId]);

  const persistNextState = useCallback(async (nextState: GameState) => {
    setState(nextState);
    setToastError(null);
    await saveGameState(nextState);
  }, []);

  const userPlayer = useMemo(
    () => state?.players.find((p) => p.isUser) ?? null,
    [state]
  );

  const userKnownHand = useMemo(() => {
    if (!state || !userPlayer) return [];
    return sortCardsBySuitAndRank(getPlayerKnownCards(state, userPlayer.id));
  }, [state, userPlayer]);

  const ledgerReport = useMemo(
    () => (state ? validateLedgerInvariants(state) : null),
    [state]
  );

  const recommendation = useMemo(() => {
    if (!state || !userPlayer || !showStrategy) return null;
    if (
      state.phase !== "PLAYING_ROUND" ||
      state.currentTurnPlayerId !== userPlayer.id
    ) {
      return null;
    }
    return generateMoveRecommendation(state, userPlayer.id, friendProfiles);
  }, [state, userPlayer, showStrategy, friendProfiles]);

  const handleRecordPlay = async (
    playerId: string,
    cardId: CardId,
    isOverride = false,
    overrideReason?: string
  ) => {
    if (!state || !state.currentRound) return;
    try {
      let next = dispatchGameAction(state, {
        type: "CARD_PLAYED",
        roundNumber: state.currentRound.roundNumber,
        playerId,
        cardId,
        isOverride,
        overrideReason,
      });

      // Record advisory recommendation vs actual choice for later calibration
      if (userPlayer && playerId === userPlayer.id && recommendation) {
        next = {
          ...next,
          recommendations: [
            ...next.recommendations,
            { ...recommendation, actualPlayedCardId: cardId },
          ],
        };
      }

      setActivePickerPlayer(null);
      await persistNextState(next);

      // Play tactile audio + non-blocking table feedback
      if (next.phase === "GAME_OVER") {
        const bhabhiName =
          next.players.find((p) => p.id === next.bhabhiPlayerId)
            ?.displayNameSnapshot ?? "Player";
        playGameOverFanfare();
        triggerFeedback("GAME_OVER", "Game Over!", `${bhabhiName} is Bhabhi`);
      } else if (next.phase === "THULLA_CONFIRMATION") {
        const thullaPlayerName =
          next.players.find((p) => p.id === playerId)?.displayNameSnapshot ??
          "Player";
        playThullaAlert();
        triggerFeedback(
          "THULLA",
          "THULLA!",
          `${thullaPlayerName} played off-suit`
        );
      } else if (
        state.phase === "PLAYING_ROUND" &&
        next.phase === "PRE_ROUND"
      ) {
        const newlySafeCount = next.safeOrderIds.length - state.safeOrderIds.length;
        if (newlySafeCount > 0) {
          const safePlayerName =
            next.players.find(
              (p) => p.id === next.safeOrderIds[next.safeOrderIds.length - 1]
            )?.displayNameSnapshot ?? "Player";
          playSafeFanfare();
          triggerFeedback("SAFE", `${safePlayerName} is SAFE!`, "Hand cleared to waste");
        } else {
          playWasteSweep();
          triggerFeedback("WASTE", "Round Cleared", "Cards moved to waste pile");
        }
      } else {
        playCardSnap();
      }
    } catch (err) {
      setToastError(
        err instanceof Error ? err.message : "Failed to record card play."
      );
    }
  };

  const handleConfirmThulla = async (recipientId: string) => {
    if (!state || !state.currentRound?.pendingThulla) return;
    const pending = state.currentRound.pendingThulla;
    try {
      const next = dispatchGameAction(state, {
        type: "THULLA_CONFIRMED",
        roundNumber: state.currentRound.roundNumber,
        thullaPlayerId: pending.thullaPlayerId,
        recipientId,
        thullaCardId: pending.thullaCardId,
        tableCardIds: pending.pileCardIds,
        correctedFromRecipientId:
          recipientId !== pending.suggestedRecipientId
            ? pending.suggestedRecipientId
            : undefined,
      });
      await persistNextState(next);
      const recName =
        next.players.find((p) => p.id === recipientId)?.displayNameSnapshot ??
        "Recipient";
      if (next.phase === "GAME_OVER") {
        playGameOverFanfare();
        triggerFeedback("GAME_OVER", "Game Over!", "Final Bhabhi decided");
      } else if (next.safeOrderIds.length > state.safeOrderIds.length) {
        playSafeFanfare();
        triggerFeedback(
          "SAFE",
          "Thulla Resolved & Player Safe!",
          `${recName} picked up ${pending.pileCardIds.length} cards`
        );
      } else {
        playCardSnap();
        triggerFeedback(
          "THULLA",
          `Pile Transferred to ${recName}`,
          `+${pending.pileCardIds.length} cards • ${recName} leads next`
        );
      }
    } catch (err) {
      setToastError(
        err instanceof Error ? err.message : "Failed to confirm Thulla."
      );
    }
  };

  const handleStartNextRound = async () => {
    if (!state || state.phase !== "PRE_ROUND" || !state.nextRoundStarterId)
      return;
    try {
      const nextRoundNumber = state.roundHistory.length + 1;
      const next = dispatchGameAction(state, {
        type: "ROUND_STARTED",
        roundNumber: nextRoundNumber,
        starterId: state.nextRoundStarterId,
        isFirstRound: false,
      });
      await persistNextState(next);
      playTurnChime();
    } catch (err) {
      setToastError(
        err instanceof Error ? err.message : "Failed to start next round."
      );
    }
  };

  const handleTransferAccept = async (requesterId: string, giverId: string) => {
    if (!state) return;
    try {
      const next = dispatchGameAction(state, {
        type: "TRANSFER_ACCEPTED",
        requesterId,
        giverId,
      });
      setShowTransferModal(false);
      await persistNextState(next);
      const giverName =
        next.players.find((p) => p.id === giverId)?.displayNameSnapshot ??
        "Player";
      if (next.phase === "GAME_OVER") {
        playGameOverFanfare();
        triggerFeedback("GAME_OVER", "Game Over!", `${giverName} went safe`);
      } else {
        playSafeFanfare();
        triggerFeedback(
          "TRANSFER",
          `${giverName} is SAFE!`,
          "Voluntary hand transfer accepted"
        );
      }
    } catch (err) {
      setToastError(
        err instanceof Error ? err.message : "Failed to record transfer."
      );
    }
  };

  const handleTransferReject = async (requesterId: string, giverId: string) => {
    if (!state) return;
    try {
      const next = dispatchGameAction(state, {
        type: "TRANSFER_REJECTED",
        requesterId,
        giverId,
      });
      setShowTransferModal(false);
      await persistNextState(next);
      playButtonTap();
    } catch (err) {
      setToastError(
        err instanceof Error ? err.message : "Failed to record rejection."
      );
    }
  };

  const handleUndo = async () => {
    if (!state) return;
    try {
      const next = undoLastGameAction(state);
      await persistNextState(next);
      playButtonTap();
    } catch (err) {
      setToastError(
        err instanceof Error ? err.message : "Nothing left to undo."
      );
    }
  };

  const handleCorrectMove = async (p: {
    targetEventId: string;
    correctedPlayerId: string;
    correctedCardId: CardId;
    reason: string;
  }) => {
    if (!state) return;
    const next = correctMoveInGame(state, p);
    setShowCorrectionModal(false);
    await persistNextState(next);
  };

  const handleSaveNotes = async () => {
    if (!state) return;
    const updated: GameState = { ...state, notes: notesDraft };
    await persistNextState(updated);
    setNotesSaved(true);
    setTimeout(() => setNotesSaved(false), 2000);
  };

  if (loading) {
    return (
      <AppShell title="Loading Game..." hideBottomNav>
        <div className="py-12 text-center text-sm text-emerald-200/80">
          Restoring game state from local storage...
        </div>
      </AppShell>
    );
  }

  if (!state) {
    return (
      <AppShell title="Game Not Found">
        <div className="rounded-2xl border border-emerald-800 bg-[#0b2e1f] p-6 text-center space-y-3">
          <p className="text-sm text-emerald-100">
            This game could not be found in local storage.
          </p>
          <Link
            href="/"
            className="inline-block rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950"
          >
            Back to Home
          </Link>
        </div>
      </AppShell>
    );
  }

  const currentTurnPlayer = state.players.find(
    (p) => p.id === state.currentTurnPlayerId
  );

  return (
    <AppShell
      title="Bhabhi Thulla Table"
      subtitle={`Saved locally • ${
        ledgerReport?.valid ? "52/52 Ledger OK" : "Discrepancy detected"
      }`}
      hideBottomNav
      rightAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowStrategy((v) => !v)}
            className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
              showStrategy
                ? "border-amber-400/50 bg-amber-400/15 text-amber-200"
                : "border-emerald-800 bg-[#071f15] text-emerald-200/70"
            }`}
            title="Toggle AI Strategy Hints"
          >
            <Sparkles className="h-3.5 w-3.5 inline mr-1" />
            AI
          </button>
          <button
            type="button"
            onClick={handleUndo}
            className="rounded-xl border border-emerald-700 bg-[#071f15] px-2.5 py-1.5 text-[11px] font-bold text-emerald-100 hover:bg-emerald-950"
            title="Undo last action"
          >
            <Undo2 className="h-3.5 w-3.5 inline mr-1" />
            Undo
          </button>
          <button
            type="button"
            onClick={() => setShowCorrectionModal(true)}
            className="rounded-xl border border-emerald-700 bg-[#071f15] px-2.5 py-1.5 text-[11px] font-bold text-emerald-100 hover:bg-emerald-950"
            title="Correct earlier move"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
        </div>
      }
    >
      <GameFeedbackOverlay event={feedbackEvent} />
      <div className="space-y-3.5">
        {toastError && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/50 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {toastError}
            </span>
            <button
              type="button"
              onClick={() => setToastError(null)}
              className="text-rose-200 underline text-[11px]"
            >
              Dismiss
            </button>
          </div>
        )}

        {ledgerReport && !ledgerReport.valid && (
          <div className="rounded-xl border border-rose-500 bg-rose-950/60 p-3 text-xs text-rose-200 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4" />
              Card Ledger Discrepancy Report
            </div>
            {ledgerReport.duplicateOrMissingMessages.map((m, i) => (
              <p key={i}>• {m}</p>
            ))}
          </div>
        )}

        {/* Virtual Table */}
        <VirtualTable
          state={state}
          onTapPlayer={(player) => {
            if (
              state.phase === "PLAYING_ROUND" &&
              player.id === state.currentTurnPlayerId
            ) {
              setActivePickerPlayer(player);
            }
          }}
        />

        {/* Primary Action Bar depending on game phase */}
        {state.phase === "PLAYING_ROUND" && currentTurnPlayer && (
          <button
            type="button"
            onClick={() => setActivePickerPlayer(currentTurnPlayer)}
            className="w-full rounded-2xl bg-amber-400 px-4 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg hover:bg-amber-300 transition-colors"
          >
            Record {currentTurnPlayer.displayNameSnapshot}&apos;s Play
          </button>
        )}

        {state.phase === "PRE_ROUND" && (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setShowTransferModal(true)}
              className="flex items-center justify-center gap-1.5 rounded-2xl border border-emerald-600/60 bg-[#0b2e1f] px-3 py-3.5 text-xs font-bold text-emerald-100 hover:bg-emerald-950"
            >
              <Handshake className="h-4 w-4 text-amber-300" />
              Voluntary Transfer
            </button>
            <button
              type="button"
              onClick={handleStartNextRound}
              className="flex items-center justify-center gap-1.5 rounded-2xl bg-amber-400 px-3 py-3.5 text-xs font-extrabold text-slate-950 shadow-lg hover:bg-amber-300"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Round {state.roundHistory.length + 1}
            </button>
          </div>
        )}

        {/* Strategy Panel (only when it's user's turn & enabled) */}
        {recommendation && (
          <StrategyPanel
            recommendation={recommendation}
            onSelectSuggestedCard={() => {
              if (userPlayer) setActivePickerPlayer(userPlayer);
            }}
          />
        )}

        {/* User's Current Hand Strip */}
        {userPlayer && state.phase !== "GAME_OVER" && (
          <section className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/85 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-emerald-100">
                Your Remaining Hand ({userKnownHand.length})
              </span>
              <span className="text-[11px] text-emerald-200/70">
                {state.wastePile.length} in waste
              </span>
            </div>
            {userKnownHand.length === 0 ? (
              <p className="text-xs text-emerald-300 font-semibold">
                {userPlayer.status === "SAFE"
                  ? "Your hand is empty — you are SAFE!"
                  : "No cards left."}
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {userKnownHand.map((cardId) => (
                  <PlayingCard
                    key={cardId}
                    cardId={cardId}
                    size="sm"
                    onClick={
                      state.phase === "PLAYING_ROUND" &&
                      state.currentTurnPlayerId === userPlayer.id
                        ? () => setActivePickerPlayer(userPlayer)
                        : undefined
                    }
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* End-Game Summary (Section 7.8) */}
        {state.phase === "GAME_OVER" && (
          <section className="rounded-3xl border border-amber-400/45 bg-[#0b2e1f] p-5 space-y-4 shadow-xl">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-amber-400/20 p-3 text-amber-300">
                <Trophy className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  Game Finished!
                </h2>
                <p className="text-xs text-emerald-200/80">
                  {state.roundHistory.length} rounds played •{" "}
                  {state.transferHistory.filter((t) => t.status === "ACCEPTED").length}{" "}
                  accepted transfer(s)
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
                <div className="text-right">
                  <div className="text-xs font-bold text-rose-200">
                    {
                      state.players.find((p) => p.id === state.bhabhiPlayerId)
                        ?.currentCardCount
                    }{" "}
                    cards remaining
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-200/80">
                Safe Order &amp; Player Summary
              </h3>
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
                        Thulla given: {stats?.thullaGiven ?? 0} • received:{" "}
                        {stats?.thullaReceived ?? 0}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-emerald-100">
                Game Notes (optional):
              </label>
              <textarea
                rows={2}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Memorable Thullas, seating notes, house rules..."
                className="w-full rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-2 text-xs text-white"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSaveNotes}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-[#071f15] py-2.5 text-xs font-bold text-emerald-100"
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  {notesSaved ? "Saved!" : "Save Notes"}
                </button>
                <button
                  type="button"
                  onClick={() => router.push("/history")}
                  className="flex-1 rounded-xl bg-amber-400 py-2.5 text-xs font-extrabold text-slate-950"
                >
                  View History
                </button>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Modals */}
      {activePickerPlayer && (
        <MoveEntrySheet
          state={state}
          player={activePickerPlayer}
          onRecordPlay={handleRecordPlay}
          onClose={() => setActivePickerPlayer(null)}
        />
      )}

      {state.phase === "THULLA_CONFIRMATION" && (
        <ThullaModal
          state={state}
          onConfirm={handleConfirmThulla}
          onUndoLastCard={handleUndo}
        />
      )}

      {showTransferModal && (
        <TransferModal
          state={state}
          onAccept={handleTransferAccept}
          onReject={handleTransferReject}
          onClose={() => setShowTransferModal(false)}
        />
      )}

      {showCorrectionModal && (
        <MoveCorrectionModal
          state={state}
          onCorrectMove={handleCorrectMove}
          onClose={() => setShowCorrectionModal(false)}
        />
      )}
    </AppShell>
  );
}
