import { NextResponse } from "next/server";
import {
  getNeonSql,
  isCloudDatabaseConfigured,
} from "@/lib/cloud/postgres";

export const dynamic = "force-dynamic";

export async function GET() {
  const configured = isCloudDatabaseConfigured();
  if (!configured) {
    return NextResponse.json({
      configured: false,
      connected: false,
      provider: "neon-postgres",
      message:
        "DATABASE_URL is not set yet. Connect Neon Postgres in Vercel Marketplace.",
    });
  }

  try {
    const sql = getNeonSql();
    await sql`SELECT 1`;
    return NextResponse.json({
      configured: true,
      connected: true,
      provider: "neon-postgres",
      message: "Neon Postgres cloud storage is connected.",
    });
  } catch (err) {
    return NextResponse.json(
      {
        configured: true,
        connected: false,
        provider: "neon-postgres",
        message:
          err instanceof Error
            ? err.message
            : "Unable to reach Neon Postgres database.",
      },
      { status: 503 }
    );
  }
}
