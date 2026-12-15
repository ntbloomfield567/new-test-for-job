import { NextRequest, NextResponse } from "next/server";
import type { PoolClient } from "pg";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { createCandidateToken, setCandidateCookie } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { isSameOriginRequest } from "@/lib/request-security";

const schema = z.object({
  fullName: z.string().trim().min(2).max(100),
  jobRole: z.string().trim().min(2).max(100),
  jobExperience: z.string().trim().min(1).max(100),
});

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!process.env.COOKIE_SECRET?.trim()) {
    console.error("Candidate registration unavailable: COOKIE_SECRET is not configured.");
    return NextResponse.json({ error: "Registration is temporarily unavailable." }, { status: 503 });
  }

  try {
    const rateLimit = await checkRateLimit(request, "candidate-registration", 20, 15 * 60);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
      );
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const knownSafeMessages = [
      "Invalid rate-limit policy.",
      "Trusted client IP is unavailable.",
      "JWT_SECRET is not configured.",
    ];
    console.error("Candidate registration rate limit unavailable.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      ...(knownSafeMessages.includes(message) ? { message } : {}),
      ...(typeof error === "object" && error !== null && "code" in error
        ? { code: String(error.code) }
        : {}),
    });
    return NextResponse.json(
      { error: "Registration is temporarily unavailable." },
      { status: 503 },
    );
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Please provide valid registration details." }, { status: 400 });
  }

  let client: PoolClient | undefined;
  let transactionOpen = false;
  try {
    client = await getPool().connect();
    await client.query("BEGIN");
    transactionOpen = true;
    const candidate = await client.query(
      `INSERT INTO candidates (full_name,job_role,job_experience) VALUES ($1,$2,$3) RETURNING id`,
      [parsed.data.fullName, parsed.data.jobRole, parsed.data.jobExperience],
    );
    const settings = await client.query(
      `SELECT key,value FROM application_settings WHERE key IN ('duration_minutes')`,
    );
    const duration = Number(settings.rows.find((r) => r.key === "duration_minutes")?.value ?? "25");
    const exam = await client.query(
      `INSERT INTO exam_sessions (candidate_id,status,duration_minutes) VALUES ($1,'not_started',$2) RETURNING id`,
      [candidate.rows[0].id, duration],
    );
    const token = await createCandidateToken(exam.rows[0].id);
    await client.query("COMMIT");
    transactionOpen = false;
    const response = NextResponse.json({
      sessionId: exam.rows[0].id,
      nextStep: `/instructions?session=${encodeURIComponent(exam.rows[0].id)}`,
    });
    setCandidateCookie(response, token);
    return response;
  } catch (error) {
    if (client && transactionOpen) {
      try {
        await client.query("ROLLBACK");
      } catch {
        console.error("Candidate registration rollback failed.");
      }
    }
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : undefined;
    console.error("Candidate registration failed.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      ...(code ? { code } : {}),
    });
    const unavailable = code?.startsWith("08") || code === "ECONNREFUSED" || code === "ETIMEDOUT";
    return NextResponse.json(
      { error: unavailable ? "Registration is temporarily unavailable." : "Registration could not be completed." },
      { status: unavailable ? 503 : 500 },
    );
  } finally {
    client?.release();
  }
}
