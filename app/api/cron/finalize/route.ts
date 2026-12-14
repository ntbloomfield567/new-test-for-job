import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { finalizeExam } from "@/lib/exam";

export async function POST(request: NextRequest) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const pool = getPool();
  const expired = await pool.query(
    `SELECT id FROM exam_sessions
     WHERE status='in_progress' AND expires_at <= NOW() LIMIT 100`,
  );
  for (const row of expired.rows) await finalizeExam(row.id);
  await pool.query(
    `WITH expired AS (
       SELECT key_hash FROM api_rate_limits WHERE expires_at <= NOW() LIMIT 1000
     )
     DELETE FROM api_rate_limits
     WHERE key_hash IN (SELECT key_hash FROM expired)`,
  );
  return NextResponse.json({ finalized: expired.rows.length });
}
