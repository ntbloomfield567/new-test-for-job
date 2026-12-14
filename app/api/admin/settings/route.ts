import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { requireAdminApi } from "@/lib/auth";
import { isSameOriginRequest } from "@/lib/request-security";

export async function GET() {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const pool = getPool();
  const rows = await pool.query(
    `SELECT key,value FROM application_settings WHERE key IN ('question_count','duration_minutes','passing_percentage')`,
  );
  return NextResponse.json(Object.fromEntries(rows.rows.map((row) => [row.key, Number(row.value)])));
}

export async function PUT(request: NextRequest) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const schema = z.object({
    questionCount: z.number().int().min(1).max(30),
    durationMinutes: z.number().int().min(1).max(180),
    passingPercentage: z.number().min(1).max(100),
  });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid settings" }, { status: 400 });
  const pool = getPool();
  await pool.query(
    `INSERT INTO application_settings (key,value) VALUES
       ('question_count',$1),('duration_minutes',$2),('passing_percentage',$3)
     ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value,updated_at=NOW()`,
    [parsed.data.questionCount, parsed.data.durationMinutes, parsed.data.passingPercentage],
  );
  return NextResponse.json({ ok: true });
}
