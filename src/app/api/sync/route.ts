import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import {
  isCloudDatabaseConfigured,
  syncWorkspaceInCloud,
} from "@/lib/cloud/postgres";
import { AppSettings, FriendProfile, GameState } from "@/types/game";

export const dynamic = "force-dynamic";

interface SyncRequestBody {
  friends?: FriendProfile[];
  games?: GameState[];
  settings?: Partial<AppSettings>;
  deletedFriendIds?: string[];
  deletedGameIds?: string[];
}

export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  try {
    if (!isCloudDatabaseConfigured()) {
      metric("cloud_sync.requests", 1, { outcome: "unconfigured" });
      return NextResponse.json(
        {
          error:
            "Cloud database is not configured on this server (missing DATABASE_URL).",
        },
        { status: 503 }
      );
    }

    const syncKey = request.headers.get("x-sync-key")?.trim() ?? "";
    if (syncKey.length < 8) {
      metric("cloud_sync.requests", 1, { outcome: "unauthorized" });
      return NextResponse.json(
        {
          error:
            "A private Cloud Sync Key of at least 8 characters is required.",
        },
        { status: 401 }
      );
    }

    const body = (await request.json()) as SyncRequestBody;
    const friends = Array.isArray(body.friends) ? body.friends : [];
    const games = Array.isArray(body.games) ? body.games : [];

    const result = await syncWorkspaceInCloud({
      syncKey,
      friends,
      games,
      settings: body.settings,
      deletedFriendIds: Array.isArray(body.deletedFriendIds)
        ? body.deletedFriendIds
        : [],
      deletedGameIds: Array.isArray(body.deletedGameIds)
        ? body.deletedGameIds
        : [],
    });

    metric("cloud_sync.requests", 1, { outcome: "success" });
    metric("cloud_sync.games_synced", result.games.length);

    return NextResponse.json({
      ok: true,
      syncedAt: result.syncedAt,
      friends: result.friends,
      games: result.games,
      conflicts: result.conflicts,
    });
  } catch (err) {
    metric("cloud_sync.requests", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Cloud synchronization failed.",
      },
      { status: 500 }
    );
  } finally {
    metric("cloud_sync.duration_ms", performance.now() - startedAt);
  }
}
