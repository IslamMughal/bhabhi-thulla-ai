import {
  applyMergedCloudSnapshot,
  getAppSettings,
  listFriends,
  listGames,
  listSyncTombstones,
  saveAppSettings,
} from "@/lib/db/bhabhi-db";
import { FriendProfile, GameState, SyncConflict } from "@/types/game";

export interface CloudStatusResponse {
  configured: boolean;
  connected: boolean;
  provider: string;
  message: string;
}

export interface CloudSyncOutcome {
  ok: boolean;
  syncedAt?: string;
  friendsCount?: number;
  gamesCount?: number;
  conflicts?: SyncConflict[];
  error?: string;
}

let syncInFlight: Promise<CloudSyncOutcome> | null = null;

export async function checkCloudDbStatus(): Promise<CloudStatusResponse> {
  try {
    const res = await fetch("/api/sync/status", { cache: "no-store" });
    return (await res.json()) as CloudStatusResponse;
  } catch {
    return {
      configured: false,
      connected: false,
      provider: "neon-postgres",
      message: "Unable to reach server (offline).",
    };
  }
}

export function generatePrivateSyncKey(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const raw = Array.from(bytes, (b) => chars[b % chars.length]).join("");
  return `BT-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

export async function syncWithCloud(overrideKey?: string): Promise<CloudSyncOutcome> {
  if (syncInFlight) return syncInFlight;

  syncInFlight = (async (): Promise<CloudSyncOutcome> => {
    const settings = await getAppSettings();
    const syncKey = (overrideKey ?? settings.cloudSyncKey ?? "").trim();

    if (syncKey.length < 8) {
      return {
        ok: false,
        error: "Set a Cloud Sync Key (8+ characters) in Settings to sync.",
      };
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return {
        ok: false,
        error: "Device is offline. Changes are saved locally and will sync later.",
      };
    }

    try {
      const [friends, games, tombstones] = await Promise.all([
        listFriends(),
        listGames(),
        listSyncTombstones(),
      ]);

      const deletedFriendIds = tombstones
        .filter((t) => t.type === "friend")
        .map((t) => t.id);
      const deletedGameIds = tombstones
        .filter((t) => t.type === "game")
        .map((t) => t.id);

      const response = await fetch("/api/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-sync-key": syncKey,
        },
        body: JSON.stringify({
          friends,
          games,
          settings: {
            defaultRulesConfig: settings.defaultRulesConfig,
            showStrategyHints: settings.showStrategyHints,
            userDisplayName: settings.userDisplayName,
          },
          deletedFriendIds,
          deletedGameIds,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        syncedAt?: string;
        friends?: FriendProfile[];
        games?: GameState[];
        conflicts?: SyncConflict[];
      };

      if (!response.ok || !data.ok || !data.syncedAt) {
        const msg = data.error ?? `Sync failed (${response.status}).`;
        await saveAppSettings({
          ...settings,
          cloudSyncKey: syncKey,
          pendingSync: true,
          lastSyncError: msg,
        });
        return { ok: false, error: msg };
      }

      await applyMergedCloudSnapshot({
        friends: data.friends ?? [],
        games: data.games ?? [],
        syncedAt: data.syncedAt,
      });

      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("bhabhi-cloud-synced"));
      }

      return {
        ok: true,
        syncedAt: data.syncedAt,
        friendsCount: data.friends?.length ?? 0,
        gamesCount: data.games?.length ?? 0,
        conflicts: data.conflicts ?? [],
      };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Network error during sync.";
      await saveAppSettings({
        ...settings,
        pendingSync: true,
        lastSyncError: msg,
      });
      return { ok: false, error: msg };
    } finally {
      syncInFlight = null;
    }
  })();

  return syncInFlight;
}
