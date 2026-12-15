import Dexie, { type Table } from "dexie";
import {
  AppSettings,
  DEFAULT_RULE_CONFIG,
  FriendProfile,
  GameState,
} from "@/types/game";

export interface SyncTombstone {
  key: string;
  id: string;
  type: "friend" | "game";
  deletedAt: string;
}

export class BhabhiThullaDatabase extends Dexie {
  friends!: Table<FriendProfile, string>;
  games!: Table<GameState, string>;
  settings!: Table<AppSettings, string>;
  syncTombstones!: Table<SyncTombstone, string>;

  constructor() {
    super("BhabhiThullaAI_v1");
    this.version(1).stores({
      friends: "id, name, createdAt",
      games: "id, status, startedAt, endedAt, lastSavedAt",
      settings: "id",
    });
    this.version(2).stores({
      friends: "id, name, createdAt",
      games: "id, status, startedAt, endedAt, lastSavedAt",
      settings: "id",
      syncTombstones: "key, type",
    });
  }
}

let dbInstance: BhabhiThullaDatabase | null = null;

export function getDb(): BhabhiThullaDatabase {
  if (!dbInstance) {
    dbInstance = new BhabhiThullaDatabase();
  }
  return dbInstance;
}

function notifyLocalChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("bhabhi-local-change"));
  }
}

export async function getAppSettings(): Promise<AppSettings> {
  const db = getDb();
  const existing = await db.settings.get("default");
  if (existing) return existing;

  const initial: AppSettings = {
    id: "default",
    defaultRulesConfig: { ...DEFAULT_RULE_CONFIG },
    showStrategyHints: true,
    lastSyncedAt: null,
    userDisplayName: "You",
    cloudSyncKey: "",
    pendingSync: false,
    lastSyncError: null,
  };
  await db.settings.put(initial);
  return initial;
}

export async function saveAppSettings(settings: AppSettings): Promise<void> {
  const db = getDb();
  await db.settings.put(settings);
}

async function markPendingSync(): Promise<void> {
  const settings = await getAppSettings();
  if (!settings.pendingSync) {
    await saveAppSettings({ ...settings, pendingSync: true });
  }
  notifyLocalChange();
}

export async function listFriends(): Promise<FriendProfile[]> {
  const db = getDb();
  return db.friends.orderBy("name").toArray();
}

export async function upsertFriend(
  friend: Omit<FriendProfile, "createdAt" | "updatedAt"> & {
    createdAt?: string;
  }
): Promise<FriendProfile> {
  const db = getDb();
  const now = new Date().toISOString();
  const existing = await db.friends.get(friend.id);
  const record: FriendProfile = {
    id: friend.id,
    name: friend.name.trim(),
    avatar: friend.avatar,
    notes: friend.notes.trim(),
    createdAt: existing?.createdAt ?? friend.createdAt ?? now,
    updatedAt: now,
  };
  await db.friends.put(record);
  await db.syncTombstones.delete(`friend:${friend.id}`);
  await markPendingSync();
  return record;
}

export async function deleteFriendProfile(friendId: string): Promise<void> {
  const db = getDb();
  await db.friends.delete(friendId);
  await db.syncTombstones.put({
    key: `friend:${friendId}`,
    id: friendId,
    type: "friend",
    deletedAt: new Date().toISOString(),
  });
  await markPendingSync();
}

export async function listGames(): Promise<GameState[]> {
  const db = getDb();
  const all = await db.games.toArray();
  return all.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export async function getGameById(
  gameId: string
): Promise<GameState | undefined> {
  const db = getDb();
  return db.games.get(gameId);
}

export async function saveGameState(state: GameState): Promise<void> {
  const db = getDb();
  await db.games.put({
    ...state,
    lastSavedAt: new Date().toISOString(),
  });
  await db.syncTombstones.delete(`game:${state.id}`);
  await markPendingSync();
}

export async function deleteGameById(gameId: string): Promise<void> {
  const db = getDb();
  await db.games.delete(gameId);
  await db.syncTombstones.put({
    key: `game:${gameId}`,
    id: gameId,
    type: "game",
    deletedAt: new Date().toISOString(),
  });
  await markPendingSync();
}

export async function getLatestActiveGame(): Promise<GameState | undefined> {
  const games = await listGames();
  return games.find((g) => g.status === "IN_PROGRESS");
}

export async function listSyncTombstones(): Promise<SyncTombstone[]> {
  const db = getDb();
  return db.syncTombstones.toArray();
}

export async function clearSyncTombstones(keys: string[]): Promise<void> {
  const db = getDb();
  await db.syncTombstones.bulkDelete(keys);
}

export async function applyMergedCloudSnapshot(params: {
  friends: FriendProfile[];
  games: GameState[];
  syncedAt: string;
}): Promise<void> {
  const db = getDb();
  await db.transaction("rw", db.friends, db.games, db.syncTombstones, async () => {
    await db.friends.clear();
    if (params.friends.length > 0) {
      await db.friends.bulkPut(params.friends);
    }
    await db.games.clear();
    if (params.games.length > 0) {
      await db.games.bulkPut(params.games);
    }
    await db.syncTombstones.clear();
  });

  const current = await getAppSettings();
  await saveAppSettings({
    ...current,
    lastSyncedAt: params.syncedAt,
    pendingSync: false,
    lastSyncError: null,
  });
}

export interface BackupPayload {
  version: "1.2";
  exportedAt: string;
  friends: FriendProfile[];
  games: GameState[];
  settings: AppSettings;
}

export async function exportBackupJson(): Promise<string> {
  const [friends, games, settings] = await Promise.all([
    listFriends(),
    listGames(),
    getAppSettings(),
  ]);
  const payload: BackupPayload = {
    version: "1.2",
    exportedAt: new Date().toISOString(),
    friends,
    games,
    settings,
  };
  return JSON.stringify(payload, null, 2);
}

export async function importBackupJson(jsonText: string): Promise<{
  friendsImported: number;
  gamesImported: number;
}> {
  const parsed = JSON.parse(jsonText) as Partial<BackupPayload>;
  if (!Array.isArray(parsed.friends) || !Array.isArray(parsed.games)) {
    throw new Error("Invalid backup file format.");
  }

  const db = getDb();
  await db.transaction("rw", db.friends, db.games, db.settings, async () => {
    for (const f of parsed.friends!) {
      await db.friends.put(f);
    }
    for (const g of parsed.games!) {
      await db.games.put(g);
    }
    if (parsed.settings) {
      await db.settings.put(parsed.settings);
    }
  });
  await markPendingSync();

  return {
    friendsImported: parsed.friends.length,
    gamesImported: parsed.games.length,
  };
}
