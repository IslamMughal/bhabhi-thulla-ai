"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { CardPickerGrid } from "@/components/cards/CardPickerGrid";
import { PlayingCard } from "@/components/cards/PlayingCard";
import {
  createStartedGame,
  validateGameSetup,
} from "@/features/game/game-engine";
import { ACE_OF_SPADES, sortCardsBySuitAndRank } from "@/features/game/deck";
import {
  getAppSettings,
  listFriends,
  saveGameState,
  upsertFriend,
} from "@/lib/db/bhabhi-db";
import {
  CardId,
  DEFAULT_RULE_CONFIG,
  FriendProfile,
  GamePlayerSetup,
  RuleConfig,
  TurnDirection,
} from "@/types/game";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Plus,
  RotateCcw,
  RotateCw,
  Sparkles,
  UserPlus,
  AlertTriangle,
} from "lucide-react";

interface DraftSeat {
  id: string;
  friendId: string | null;
  isUser: boolean;
  displayName: string;
  avatar: string;
  initialCardCount: number;
}

export default function NewGameSetupPage() {
  const router = useRouter();
  const [friends, setFriends] = useState<FriendProfile[]>([]);
  const [rulesConfig, setRulesConfig] =
    useState<RuleConfig>(DEFAULT_RULE_CONFIG);

  const [seats, setSeats] = useState<DraftSeat[]>([
    {
      id: "p1",
      friendId: null,
      isUser: true,
      displayName: "You",
      avatar: "Y",
      initialCardCount: 11,
    },
    {
      id: "p2",
      friendId: null,
      isUser: false,
      displayName: "Player 2",
      avatar: "2",
      initialCardCount: 11,
    },
    {
      id: "p3",
      friendId: null,
      isUser: false,
      displayName: "Player 3",
      avatar: "3",
      initialCardCount: 10,
    },
    {
      id: "p4",
      friendId: null,
      isUser: false,
      displayName: "Player 4",
      avatar: "4",
      initialCardCount: 10,
    },
    {
      id: "p5",
      friendId: null,
      isUser: false,
      displayName: "Player 5",
      avatar: "5",
      initialCardCount: 10,
    },
  ]);

  const [selectedUserCards, setSelectedUserCards] = useState<Set<CardId>>(
    new Set()
  );
  const [explicitAceOwnerId, setExplicitAceOwnerId] = useState<string>("");
  const [quickFriendName, setQuickFriendName] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([listFriends(), getAppSettings()]).then(([f, s]) => {
      setFriends(f);
      setRulesConfig(s.defaultRulesConfig);
      setSeats((prev) =>
        prev.map((seat) =>
          seat.isUser
            ? {
                ...seat,
                displayName: s.userDisplayName || "You",
                avatar: (s.userDisplayName || "Y")[0].toUpperCase(),
              }
            : seat
        )
      );
    });
  }, []);

  const userSeat = seats.find((s) => s.isUser) ?? seats[0];
  const userHasAce = selectedUserCards.has(ACE_OF_SPADES);

  const participants: GamePlayerSetup[] = useMemo(
    () =>
      seats.map((s, idx) => ({
        id: s.id,
        friendId: s.friendId,
        isUser: s.isUser,
        displayName: s.displayName,
        avatar: s.avatar || s.displayName[0] || "?",
        seatIndex: idx,
        initialCardCount: s.initialCardCount,
        hasAceOfSpades: userHasAce
          ? s.id === userSeat.id
          : s.id === explicitAceOwnerId,
      })),
    [seats, userHasAce, userSeat.id, explicitAceOwnerId]
  );

  const initialHandsByPlayer = useMemo(() => {
    const map: Record<string, CardId[]> = {
      [userSeat.id]: Array.from(selectedUserCards),
    };
    if (!userHasAce && explicitAceOwnerId) {
      map[explicitAceOwnerId] = [ACE_OF_SPADES];
    }
    return map;
  }, [userSeat.id, selectedUserCards, userHasAce, explicitAceOwnerId]);

  const validation = useMemo(
    () =>
      validateGameSetup({
        participants,
        initialHandsByPlayer,
        rulesConfig,
      }),
    [participants, initialHandsByPlayer, rulesConfig]
  );

  const distributeEvenly = (targetSeats: DraftSeat[]) => {
    const count = targetSeats.length;
    const base = Math.floor(52 / count);
    const rem = 52 % count;
    return targetSeats.map((s, idx) => ({
      ...s,
      initialCardCount: base + (idx < rem ? 1 : 0),
    }));
  };

  const handlePlayerCountChange = (newCount: number) => {
    const clamped = Math.max(2, Math.min(10, newCount));
    setSeats((prev) => {
      let next = [...prev];
      if (clamped > prev.length) {
        for (let i = prev.length; i < clamped; i++) {
          next.push({
            id: `p${Date.now()}-${i}`,
            friendId: null,
            isUser: false,
            displayName: `Player ${i + 1}`,
            avatar: `${i + 1}`,
            initialCardCount: 0,
          });
        }
      } else if (clamped < prev.length) {
        // Keep user seat, trim from end
        const withoutTrim = prev.filter((s) => s.isUser);
        const others = prev.filter((s) => !s.isUser).slice(0, clamped - 1);
        next = [...withoutTrim, ...others];
      }
      return distributeEvenly(next);
    });
  };

  const moveSeat = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= seats.length) return;
    setSeats((prev) => {
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const handleAddQuickFriend = async () => {
    const trimmed = quickFriendName.trim();
    if (!trimmed) return;
    const created = await upsertFriend({
      id: `friend-${Date.now()}`,
      name: trimmed,
      avatar: trimmed[0].toUpperCase(),
      notes: "",
    });
    setFriends((prev) =>
      [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
    );
    setQuickFriendName("");

    // Auto-assign to first generic placeholder seat if available
    setSeats((prev) => {
      const idx = prev.findIndex(
        (s) => !s.isUser && !s.friendId && s.displayName.startsWith("Player ")
      );
      if (idx === -1) return prev;
      const copy = [...prev];
      copy[idx] = {
        ...copy[idx],
        friendId: created.id,
        displayName: created.name,
        avatar: created.avatar,
      };
      return copy;
    });
  };

  const handleToggleUserCard = (cardId: CardId) => {
    setSelectedUserCards((prev) => {
      const next = new Set(prev);
      if (next.has(cardId)) {
        next.delete(cardId);
      } else {
        if (next.size >= userSeat.initialCardCount) {
          return prev;
        }
        next.add(cardId);
      }
      return next;
    });
  };

  const handleStartGame = async () => {
    setErrorMsg(null);
    if (!validation.valid) {
      setErrorMsg(validation.errors[0] ?? "Fix setup errors before starting.");
      return;
    }

    try {
      const gameId = `game-${Date.now()}`;
      const state = createStartedGame({
        gameId,
        participants,
        initialHandsByPlayer,
        rulesConfig,
      });
      await saveGameState(state);
      router.push(`/game/${gameId}`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to start game."
      );
    }
  };

  const seatOrderPreview = useMemo(() => {
    if (rulesConfig.turnDirection === "RIGHT_TO_LEFT") {
      return seats.map((s) => s.displayName).join(" → ");
    }
    return [seats[0], ...seats.slice(1).reverse()]
      .map((s) => s.displayName)
      .join(" → ");
  }, [seats, rulesConfig.turnDirection]);

  return (
    <AppShell
      title="New Game Setup"
      subtitle="Configure players, seats, 52-card deal & your hand"
    >
      <div className="space-y-4">
        {/* 1. Player Count & Quick Friend Add */}
        <section className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/90 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">
                1. Players at Table ({seats.length})
              </h2>
              <p className="text-[11px] text-emerald-200/75">
                Choose 2–10 participants and assign saved friends
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handlePlayerCountChange(seats.length - 1)}
                className="h-9 w-9 rounded-xl border border-emerald-700 bg-[#071f15] font-bold text-white hover:bg-emerald-900"
              >
                -
              </button>
              <span className="w-8 text-center text-sm font-extrabold text-amber-300">
                {seats.length}
              </span>
              <button
                type="button"
                onClick={() => handlePlayerCountChange(seats.length + 1)}
                className="h-9 w-9 rounded-xl border border-emerald-700 bg-[#071f15] font-bold text-white hover:bg-emerald-900"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Quick-add new friend name..."
              value={quickFriendName}
              onChange={(e) => setQuickFriendName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddQuickFriend();
                }
              }}
              className="flex-1 rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-2 text-xs text-white placeholder:text-emerald-200/40"
            />
            <button
              type="button"
              onClick={handleAddQuickFriend}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </section>

        {/* 2. Seat Assignment, Direction & Card Counts */}
        <section className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/90 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white">
              2. Seating &amp; Dealt Card Counts
            </h2>
            <button
              type="button"
              onClick={() => setSeats((prev) => distributeEvenly(prev))}
              className="rounded-lg border border-emerald-600/60 bg-[#071f15] px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-950"
            >
              Auto-balance 52
            </button>
          </div>

          {/* Direction selector */}
          <div className="grid grid-cols-2 gap-2">
            {(["RIGHT_TO_LEFT", "LEFT_TO_RIGHT"] as TurnDirection[]).map(
              (dir) => {
                const active = rulesConfig.turnDirection === dir;
                return (
                  <button
                    key={dir}
                    type="button"
                    onClick={() =>
                      setRulesConfig((r) => ({ ...r, turnDirection: dir }))
                    }
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                      active
                        ? "border-amber-400 bg-amber-400/20 text-amber-200"
                        : "border-emerald-800 bg-[#071f15] text-emerald-200/70"
                    }`}
                  >
                    {dir === "RIGHT_TO_LEFT" ? (
                      <RotateCcw className="h-3.5 w-3.5" />
                    ) : (
                      <RotateCw className="h-3.5 w-3.5" />
                    )}
                    {dir === "RIGHT_TO_LEFT" ? "Right-to-Left" : "Left-to-Right"}
                  </button>
                );
              }
            )}
          </div>

          <div className="rounded-xl bg-[#071f15]/80 border border-emerald-800/60 px-3 py-2 text-[11px] text-emerald-200/80">
            <strong className="text-amber-300">Seat Order Preview:</strong>{" "}
            {seatOrderPreview}
          </div>

          <div className="space-y-2">
            {seats.map((seat, idx) => (
              <div
                key={seat.id}
                className="flex items-center gap-2 rounded-xl border border-emerald-800/70 bg-[#071f15]/85 p-2.5"
              >
                <span className="w-6 text-center text-xs font-extrabold text-amber-300">
                  #{idx + 1}
                </span>

                {seat.isUser ? (
                  <div className="flex-1 flex items-center gap-2">
                    <input
                      type="text"
                      value={seat.displayName}
                      onChange={(e) =>
                        setSeats((prev) =>
                          prev.map((s) =>
                            s.id === seat.id
                              ? {
                                  ...s,
                                  displayName: e.target.value,
                                  avatar: (e.target.value[0] || "Y").toUpperCase(),
                                }
                              : s
                          )
                        )
                      }
                      className="w-full rounded-lg border border-sky-500/40 bg-[#0b2e1f] px-2.5 py-1.5 text-xs font-bold text-white"
                    />
                    <span className="shrink-0 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                      YOU
                    </span>
                  </div>
                ) : (
                  <div className="flex-1 flex gap-1.5">
                    <select
                      value={seat.friendId ?? "__custom__"}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "__custom__") {
                          setSeats((prev) =>
                            prev.map((s) =>
                              s.id === seat.id ? { ...s, friendId: null } : s
                            )
                          );
                        } else {
                          const f = friends.find((fr) => fr.id === val);
                          if (f) {
                            setSeats((prev) =>
                              prev.map((s) =>
                                s.id === seat.id
                                  ? {
                                      ...s,
                                      friendId: f.id,
                                      displayName: f.name,
                                      avatar: f.avatar,
                                    }
                                  : s
                              )
                            );
                          }
                        }
                      }}
                      className="flex-1 rounded-lg border border-emerald-700 bg-[#0b2e1f] px-2 py-1.5 text-xs font-semibold text-white"
                    >
                      <option value="__custom__">Guest / Custom Name</option>
                      {friends.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                    {!seat.friendId && (
                      <input
                        type="text"
                        value={seat.displayName}
                        onChange={(e) =>
                          setSeats((prev) =>
                            prev.map((s) =>
                              s.id === seat.id
                                ? {
                                    ...s,
                                    displayName: e.target.value,
                                    avatar: (
                                      e.target.value[0] || "?"
                                    ).toUpperCase(),
                                  }
                                : s
                            )
                          )
                        }
                        className="w-28 rounded-lg border border-emerald-700 bg-[#0b2e1f] px-2 py-1.5 text-xs text-white"
                      />
                    )}
                  </div>
                )}

                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    max={52}
                    aria-label={`Card count for ${seat.displayName}`}
                    value={seat.initialCardCount}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      setSeats((prev) =>
                        prev.map((s) =>
                          s.id === seat.id
                            ? { ...s, initialCardCount: val }
                            : s
                        )
                      );
                    }}
                    className="w-14 rounded-lg border border-emerald-700 bg-[#0b2e1f] px-2 py-1.5 text-center text-xs font-extrabold text-amber-300"
                  />
                  <button
                    type="button"
                    onClick={() => moveSeat(idx, -1)}
                    disabled={idx === 0}
                    className="rounded-lg p-1.5 text-emerald-200 hover:bg-emerald-900 disabled:opacity-25"
                    aria-label="Move seat up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSeat(idx, 1)}
                    disabled={idx === seats.length - 1}
                    className="rounded-lg p-1.5 text-emerald-200 hover:bg-emerald-900 disabled:opacity-25"
                    aria-label="Move seat down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div
            className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold ${
              validation.totalCards === 52
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                : "border-rose-500/50 bg-rose-500/15 text-rose-200"
            }`}
          >
            <span>Total Dealt Cards</span>
            <span>
              {validation.totalCards} / 52{" "}
              {validation.discrepancy !== 0 &&
                `(${
                  validation.discrepancy > 0
                    ? `+${validation.discrepancy} extra`
                    : `${Math.abs(validation.discrepancy)} short`
                })`}
            </span>
          </div>
        </section>

        {/* 3. Own Hand Card Picker */}
        <section className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/90 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">
                3. Select Your Initial Hand
              </h2>
              <p className="text-[11px] text-emerald-200/75">
                Tap cards dealt to {userSeat.displayName}
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                selectedUserCards.size === userSeat.initialCardCount
                  ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/40"
                  : "bg-amber-400/20 text-amber-200 border border-amber-400/40"
              }`}
            >
              {selectedUserCards.size} / {userSeat.initialCardCount}
            </span>
          </div>

          {selectedUserCards.size > 0 && (
            <div className="flex flex-wrap gap-1.5 rounded-xl bg-[#071f15]/80 p-2.5 border border-emerald-800/60">
              {sortCardsBySuitAndRank(Array.from(selectedUserCards)).map(
                (cardId) => (
                  <PlayingCard
                    key={cardId}
                    cardId={cardId}
                    size="xs"
                    selected
                    onClick={() => handleToggleUserCard(cardId)}
                  />
                )
              )}
            </div>
          )}

          <CardPickerGrid
            selectedCards={selectedUserCards}
            onToggleCard={handleToggleUserCard}
            compact
          />
        </section>

        {/* 4. Ace of Spades Holder */}
        <section className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/90 p-4 space-y-2.5">
          <h2 className="text-sm font-bold text-white">
            4. Ace of Spades (A♠) Holder
          </h2>
          {userHasAce ? (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2.5 text-xs font-semibold text-emerald-200">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span>
                You selected A♠ — {userSeat.displayName} will start Round 1.
              </span>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-emerald-200/80">
                Since A♠ is not in your hand, select which friend holds A♠ to
                start Round 1:
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {seats
                  .filter((s) => !s.isUser)
                  .map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setExplicitAceOwnerId(s.id)}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
                        explicitAceOwnerId === s.id
                          ? "border-amber-400 bg-amber-400/20 text-amber-200"
                          : "border-emerald-800 bg-[#071f15] text-emerald-100/80"
                      }`}
                    >
                      ♠ {s.displayName}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </section>

        {/* Validation summary & Start Button */}
        {(errorMsg || !validation.valid) && (
          <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-3 space-y-1">
            {errorMsg && (
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-300">
                <AlertTriangle className="h-4 w-4" />
                {errorMsg}
              </div>
            )}
            {validation.errors.map((err, i) => (
              <p key={i} className="text-xs text-amber-200/90">
                • {err}
              </p>
            ))}
          </div>
        )}

        <button
          type="button"
          disabled={!validation.valid}
          onClick={handleStartGame}
          className="w-full flex items-center justify-center gap-2 rounded-2xl bg-amber-400 px-5 py-4 text-base font-extrabold text-slate-950 shadow-xl hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          <Sparkles className="h-5 w-5" />
          Start Game
        </button>
      </div>
    </AppShell>
  );
}
