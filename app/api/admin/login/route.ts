import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { createAdminToken, setAdminCookie } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { isSameOriginRequest } from "@/lib/request-security";

const loginSchema = z.object({
  username: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(200),
});
function reportLoginError(error: unknown) {
  const details =
    error instanceof Error
      ? {
          name: error.name,
          message: error.message,
          code:
            typeof error === "object" && "code" in error
              ? String(error.code)
              : undefined,
        }
      : { name: "UnknownError" };
  console.error("Admin login failed:", details);
}

function isDatabaseUnavailable(error: unknown) {
  if (typeof error !== "object" || error === null || !("code" in error)) return false;
  const code = String(error.code);
  return (
    code.startsWith("08") ||
    ["ECONNREFUSED", "ECONNRESET", "ENOTFOUND", "ETIMEDOUT", "EHOSTUNREACH"].includes(code)
  );
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let rateLimit: Awaited<ReturnType<typeof checkRateLimit>>;
  try {
    rateLimit = await checkRateLimit(request, "admin-login", 10, 15 * 60);
  } catch (error) {
    reportLoginError(error);
    return NextResponse.json(
      { error: "Unable to sign in at this time. Please try again later." },
      { status: 503 },
    );
  }
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid credentials" }, { status: 400 });

  try {
    const pool = getPool();
    const result = await pool.query(
      `SELECT id,password_hash,is_active FROM admins WHERE username=$1`,
      [parsed.data.username],
    );
    const admin = result.rows[0];
    const valid =
      admin?.is_active && (await bcrypt.compare(parsed.data.password, admin.password_hash));

    if (!valid) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const token = await createAdminToken(admin.id);
    const response = NextResponse.json({ ok: true });
    setAdminCookie(response, token);
    await pool.query(
      `INSERT INTO admin_sessions (admin_id,expires_at) VALUES ($1,NOW() + interval '8 hours')`,
      [admin.id],
    );
    return response;
  } catch (error) {
    reportLoginError(error);
    return NextResponse.json(
      { error: "Unable to sign in at this time. Please try again later." },
      { status: isDatabaseUnavailable(error) ? 503 : 500 },
    );
  }
}
