import { createHash } from "node:crypto";
import net from "node:net";
import { neon } from "@neondatabase/serverless";
import {
  AppSettings,
  FriendProfile,
  GameEvent,
  GameState,
  SyncConflict,
} from "@/types/game";

type SqlClient = ReturnType<typeof neon>;

let cachedSql: SqlClient | null = null;
let schemaReady = false;

export function getDatabaseUrl(): string | null {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || null;
}

export function isCloudDatabaseConfigured(): boolean {
  return Boolean(getDatabaseUrl());
}

/**
 * Lazy Neon client initialization (safe during `next build` when env vars are unset).
 */
export function getNeonSql(): SqlClient {
  const url = getDatabaseUrl();
  if (!url) {
    throw new Error(
      "Cloud database is not configured. Add Neon Postgres in Vercel Marketplace (DATABASE_URL)."
    );
  }
  if (!cachedSql) {
    // Avoid Node 22 Happy Eyeballs 250ms timeout on higher-latency networks
    try {
      net.setDefaultAutoSelectFamily(false);
    } catch {
      // Ignore in runtimes that disallow changing socket defaults
    }
    cachedSql = neon(url);
  }
  return cachedSql;
}

export function hashSyncKey(syncKey: string): string {
  return createHash("sha256")
    .update(`bhabhi-thulla-ai-v1:${syncKey.trim()}`)
    .digest("hex");
}

export async function ensureCloudSchema(): Promise<void> {
  if (schemaReady) return;
  const sql = getNeonSql();

  await sql`
    CREATE TABLE IF NOT EXISTS cloud_friends (
      owner_hash TEXT NOT NULL,
      id TEXT NOT NULL,
      name TEXT NOT NULL,
      avatar TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL,
      deleted_at TIMESTAMPTZ NULL,
      PRIMARY KEY (owner_hash, id)
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS cloud_games (
      owner_hash TEXT NOT NULL,
      id TEXT NOT NULL,
      status TEXT NOT NULL,
      phase TEXT NOT NULL,
      started_at TIMESTAMPTZ NOT NULL,
      ended_at TIMESTAMPTZ NULL,
      last_saved_at TIMESTAMPTZ NOT NULL,
      rules_version TEXT NOT NULL,
      event_count INTEGER NOT NULL DEFAULT 0,
      state_json JSONB NOT NULL,
      deleted_at TIMESTAMPTZ NULL,
      PRIMARY KEY (owner_hash, id)
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS cloud_game_events (
      owner_hash TEXT NOT NULL,
      game_id TEXT NOT NULL,
      event_id TEXT NOT NULL,
      sequence_no INTEGER NOT NULL,
      event_type TEXT NOT NULL,
      payload_json JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL,
      PRIMARY KEY (owner_hash, game_id, event_id)
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS cloud_settings (
      owner_hash TEXT PRIMARY KEY,
      settings_json JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL
    )
  `;

  schemaReady = true;
}

function isPrefixEvents(shorter: GameEvent[], longer: GameEvent[]): boolean {
  if (shorter.length > longer.length) return false;
  for (let i = 0; i < shorter.length; i++) {
    if (shorter[i].id !== longer[i].id) return false;
  }
  return true;
}

export function resolveGameMerge(
  localGame: GameState,
  cloudGame: GameState
): { winner: GameState; conflict: SyncConflict | null } {
  const localEvents = localGame.events ?? [];
  const cloudEvents = cloudGame.events ?? [];

  if (localEvents.length === cloudEvents.length) {
    const identical = isPrefixEvents(localEvents, cloudEvents);
    if (identical) {
      // Same event stream; pick newer lastSavedAt (e.g. updated notes)
      const winner =
        localGame.lastSavedAt >= cloudGame.lastSavedAt ? localGame : cloudGame;
      return { winner, conflict: null };
    }
  } else if (localEvents.length > cloudEvents.length) {
    if (isPrefixEvents(cloudEvents, localEvents)) {
      return { winner: localGame, conflict: null };
    }
  } else {
    if (isPrefixEvents(localEvents, cloudEvents)) {
      return { winner: cloudGame, conflict: null };
    }
  }

  // Event streams diverged (e.g., offline undo/edit on one device while another progressed)
  const winner =
    localGame.lastSavedAt >= cloudGame.lastSavedAt ? localGame : cloudGame;
  return {
    winner,
    conflict: {
      entityType: "game",
      id: localGame.id,
      reason:
        "Conflicting edits detected across devices; preserved the more recently saved version.",
      localLastSavedAt: localGame.lastSavedAt,
      cloudLastSavedAt: cloudGame.lastSavedAt,
      localEventCount: localEvents.length,
      cloudEventCount: cloudEvents.length,
    },
  };
}

export async function syncWorkspaceInCloud(params: {
  syncKey: string;
  friends: FriendProfile[];
  games: GameState[];
  settings?: Partial<AppSettings>;
  deletedFriendIds?: string[];
  deletedGameIds?: string[];
}): Promise<{
  syncedAt: string;
  friends: FriendProfile[];
  games: GameState[];
  conflicts: SyncConflict[];
}> {
  await ensureCloudSchema();
  const sql = getNeonSql();
  const ownerHash = hashSyncKey(params.syncKey);
  const now = new Date().toISOString();
  const conflicts: SyncConflict[] = [];

  // 1. Apply explicit deletions first
  for (const fid of params.deletedFriendIds ?? []) {
    await sql`
      UPDATE cloud_friends
      SET deleted_at = ${now}, updated_at = ${now}
      WHERE owner_hash = ${ownerHash} AND id = ${fid}
    `;
  }

  for (const gid of params.deletedGameIds ?? []) {
    await sql`
      UPDATE cloud_games
      SET deleted_at = ${now}, last_saved_at = ${now}
      WHERE owner_hash = ${ownerHash} AND id = ${gid}
    `;
  }

  // 2. Fetch existing cloud friends & upsert newer local friends
  const existingFriendRows = (await sql`
    SELECT id, name, avatar, notes, created_at, updated_at, deleted_at
    FROM cloud_friends
    WHERE owner_hash = ${ownerHash}
  `) as Array<{
    id: string;
    name: string;
    avatar: string;
    notes: string;
    created_at: string | Date;
    updated_at: string | Date;
    deleted_at: string | Date | null;
  }>;

  const friendMap = new Map<string, FriendProfile>();
  const deletedFriends = new Set<string>();

  for (const row of existingFriendRows) {
    if (row.deleted_at) {
      deletedFriends.add(row.id);
      continue;
    }
    friendMap.set(row.id, {
      id: row.id,
      name: row.name,
      avatar: row.avatar,
      notes: row.notes,
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString(),
    });
  }

  for (const localFriend of params.friends) {
    if (deletedFriends.has(localFriend.id)) continue;
    const cloudFriend = friendMap.get(localFriend.id);
    if (!cloudFriend || localFriend.updatedAt >= cloudFriend.updatedAt) {
      friendMap.set(localFriend.id, localFriend);
      await sql`
        INSERT INTO cloud_friends (
          owner_hash, id, name, avatar, notes, created_at, updated_at, deleted_at
        )
        VALUES (
          ${ownerHash},
          ${localFriend.id},
          ${localFriend.name},
          ${localFriend.avatar},
          ${localFriend.notes},
          ${localFriend.createdAt},
          ${localFriend.updatedAt},
          NULL
        )
        ON CONFLICT (owner_hash, id) DO UPDATE SET
          name = EXCLUDED.name,
          avatar = EXCLUDED.avatar,
          notes = EXCLUDED.notes,
          updated_at = EXCLUDED.updated_at,
          deleted_at = NULL
      `;
    }
  }

  // 3. Fetch existing cloud games, resolve merges/conflicts, and upsert games + immutable events
  const existingGameRows = (await sql`
    SELECT id, state_json, deleted_at
    FROM cloud_games
    WHERE owner_hash = ${ownerHash}
  `) as Array<{
    id: string;
    state_json: GameState;
    deleted_at: string | Date | null;
  }>;

  const gameMap = new Map<string, GameState>();
  const deletedGames = new Set<string>();

  for (const row of existingGameRows) {
    if (row.deleted_at) {
      deletedGames.add(row.id);
      continue;
    }
    gameMap.set(row.id, row.state_json);
  }

  for (const localGame of params.games) {
    if (deletedGames.has(localGame.id)) continue;
    const cloudGame = gameMap.get(localGame.id);

    let toPersist: GameState = localGame;
    if (cloudGame) {
      const merged = resolveGameMerge(localGame, cloudGame);
      toPersist = merged.winner;
      if (merged.conflict) {
        conflicts.push(merged.conflict);
      }
    }

    gameMap.set(toPersist.id, toPersist);

    if (toPersist === localGame || !cloudGame) {
      await sql`
        INSERT INTO cloud_games (
          owner_hash, id, status, phase, started_at, ended_at,
          last_saved_at, rules_version, event_count, state_json, deleted_at
        )
        VALUES (
          ${ownerHash},
          ${toPersist.id},
          ${toPersist.status},
          ${toPersist.phase},
          ${toPersist.startedAt},
          ${toPersist.endedAt},
          ${toPersist.lastSavedAt},
          ${toPersist.rulesConfig.rulesVersion},
          ${toPersist.events.length},
          ${JSON.stringify(toPersist)}::jsonb,
          NULL
        )
        ON CONFLICT (owner_hash, id) DO UPDATE SET
          status = EXCLUDED.status,
          phase = EXCLUDED.phase,
          ended_at = EXCLUDED.ended_at,
          last_saved_at = EXCLUDED.last_saved_at,
          rules_version = EXCLUDED.rules_version,
          event_count = EXCLUDED.event_count,
          state_json = EXCLUDED.state_json,
          deleted_at = NULL
      `;

      // Persist immutable events idempotently
      for (const ev of toPersist.events) {
        await sql`
          INSERT INTO cloud_game_events (
            owner_hash, game_id, event_id, sequence_no, event_type, payload_json, created_at
          )
          VALUES (
            ${ownerHash},
            ${toPersist.id},
            ${ev.id},
            ${ev.sequenceNo},
            ${ev.type},
            ${JSON.stringify(ev.payload)}::jsonb,
            ${ev.createdAt}
          )
          ON CONFLICT (owner_hash, game_id, event_id) DO NOTHING
        `;
      }
    }
  }

  // 4. Persist non-secret settings snapshot
  if (params.settings) {
    const safeSettings = {
      defaultRulesConfig: params.settings.defaultRulesConfig,
      showStrategyHints: params.settings.showStrategyHints,
      userDisplayName: params.settings.userDisplayName,
    };
    await sql`
      INSERT INTO cloud_settings (owner_hash, settings_json, updated_at)
      VALUES (${ownerHash}, ${JSON.stringify(safeSettings)}::jsonb, ${now})
      ON CONFLICT (owner_hash) DO UPDATE SET
        settings_json = EXCLUDED.settings_json,
        updated_at = EXCLUDED.updated_at
    `;
  }

  const mergedFriends = Array.from(friendMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  const mergedGames = Array.from(gameMap.values()).sort((a, b) =>
    b.startedAt.localeCompare(a.startedAt)
  );

  return {
    syncedAt: now,
    friends: mergedFriends,
    games: mergedGames,
    conflicts,
  };
}
