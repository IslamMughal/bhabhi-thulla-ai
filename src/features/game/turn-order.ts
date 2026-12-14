import { GamePlayer, RuleConfig, TurnDirection } from "@/types/game";

export function getOrderedPlayersBySeat(players: GamePlayer[]): GamePlayer[] {
  return [...players].sort((a, b) => a.seatIndex - b.seatIndex);
}

export function getActivePlayers(players: GamePlayer[]): GamePlayer[] {
  return getOrderedPlayersBySeat(players).filter((p) => p.status === "ACTIVE");
}

export function getStepDelta(direction: TurnDirection): 1 | -1 {
  return direction === "RIGHT_TO_LEFT" ? 1 : -1;
}

/**
 * Returns the turn order of active players for a round starting at `starterId`.
 */
export function getRoundTurnOrder(
  players: GamePlayer[],
  starterId: string,
  direction: TurnDirection
): GamePlayer[] {
  const ordered = getOrderedPlayersBySeat(players);
  const startIdx = ordered.findIndex((p) => p.id === starterId);
  if (startIdx === -1) {
    throw new Error(`Starter player not found: ${starterId}`);
  }

  const delta = getStepDelta(direction);
  const n = ordered.length;
  const result: GamePlayer[] = [];

  for (let offset = 0; offset < n; offset++) {
    const idx = (((startIdx + offset * delta) % n) + n) % n;
    const player = ordered[idx];
    if (player.status === "ACTIVE") {
      result.push(player);
    }
  }

  return result;
}

/**
 * Finds the next active player strictly after `fromPlayerId` in the configured direction.
 */
export function getNextActivePlayerAfter(
  players: GamePlayer[],
  fromPlayerId: string,
  direction: TurnDirection
): GamePlayer | null {
  const ordered = getOrderedPlayersBySeat(players);
  const fromIdx = ordered.findIndex((p) => p.id === fromPlayerId);
  if (fromIdx === -1) return null;

  const delta = getStepDelta(direction);
  const n = ordered.length;

  for (let offset = 1; offset <= n; offset++) {
    const idx = (((fromIdx + offset * delta) % n) + n) % n;
    const candidate = ordered[idx];
    if (candidate.status === "ACTIVE") {
      return candidate;
    }
  }

  return null;
}

/**
 * Resolves the starter for the next round, handling the case where the
 * designated starter has already become SAFE (OQ-05 / OQ-06).
 */
export function resolveStarterPlayerId(
  players: GamePlayer[],
  designatedStarterId: string | null,
  previousRoundStarterId: string | null,
  rulesConfig: RuleConfig
): string | null {
  const active = getActivePlayers(players);
  if (active.length <= 1) return null;

  if (designatedStarterId) {
    const designated = players.find((p) => p.id === designatedStarterId);
    if (designated && designated.status === "ACTIVE") {
      return designated.id;
    }
  }

  const anchorId =
    rulesConfig.fallbackStarterRule === "NEXT_ACTIVE_AFTER_ROUND_STARTER" &&
    previousRoundStarterId
      ? previousRoundStarterId
      : designatedStarterId ?? previousRoundStarterId;

  if (anchorId) {
    const fallback = getNextActivePlayerAfter(
      players,
      anchorId,
      rulesConfig.turnDirection
    );
    if (fallback) return fallback.id;
  }

  return active[0]?.id ?? null;
}
