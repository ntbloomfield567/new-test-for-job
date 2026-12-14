import { createHmac } from "node:crypto";
import { getPool } from "./db";

type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

export async function checkRateLimit(
  request: Request,
  scope: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  if (!Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(windowSeconds) || windowSeconds < 1) {
    throw new Error("Invalid rate-limit policy.");
  }

  const forwardedIp = request.headers.get("x-forwarded-for")?.trim();
  const identifier =
    forwardedIp || (process.env.NODE_ENV === "development" ? "localhost" : "");
  if (!identifier) {
    throw new Error("Trusted client IP is unavailable.");
  }

  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) throw new Error("JWT_SECRET is not configured.");

  const keyHash = createHmac("sha256", secret)
    .update(`${scope}:${identifier}`)
    .digest("hex");
  const result = await getPool().query(
    `INSERT INTO api_rate_limits (key_hash,window_started_at,request_count,expires_at)
     VALUES ($1,NOW(),1,NOW() + ($2::int * INTERVAL '1 second'))
     ON CONFLICT (key_hash) DO UPDATE SET
       request_count = CASE
         WHEN api_rate_limits.window_started_at <= NOW() - ($2::int * INTERVAL '1 second') THEN 1
         ELSE api_rate_limits.request_count + 1
       END,
       window_started_at = CASE
         WHEN api_rate_limits.window_started_at <= NOW() - ($2::int * INTERVAL '1 second') THEN NOW()
         ELSE api_rate_limits.window_started_at
       END,
       expires_at = CASE
         WHEN api_rate_limits.window_started_at <= NOW() - ($2::int * INTERVAL '1 second')
           THEN NOW() + ($2::int * INTERVAL '1 second')
         ELSE api_rate_limits.expires_at
       END
     RETURNING request_count,
       GREATEST(1, CEIL(EXTRACT(EPOCH FROM (expires_at - NOW()))))::int AS retry_after_seconds`,
    [keyHash, windowSeconds],
  );

  const requestCount = Number(result.rows[0].request_count);
  return {
    allowed: requestCount <= limit,
    retryAfterSeconds: Number(result.rows[0].retry_after_seconds),
  };
}
