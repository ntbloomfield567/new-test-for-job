import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { finalizeExpiredExams } from "@/lib/exam";

export async function GET(request: NextRequest) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const pool = getPool();
  const finalized = await finalizeExpiredExams();
  await pool.query(
    `WITH expired AS (
       SELECT key_hash FROM public.api_rate_limits
       WHERE expires_at <= clock_timestamp() LIMIT 1000
     )
     DELETE FROM public.api_rate_limits
     WHERE key_hash IN (SELECT key_hash FROM expired)`,
  );
  return NextResponse.json({ finalized });
}
