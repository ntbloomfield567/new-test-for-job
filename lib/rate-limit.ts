import { createHmac } from "node:crypto";
import { getPool } from "./db";
import type { PoolClient } from "pg";

type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

function maskDatabaseUser(username: string): string {
  return username.length > 2
    ? `${username[0]}***${username[username.length - 1]}`
    : "***";
}

async function logRateLimitDatabaseDiagnostics(
  client: PoolClient,
  error: unknown,
): Promise<void> {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : undefined;
  const message =
    error instanceof Error && code === "42P01" &&
    /^relation "[a-zA-Z0-9_.]+" does not exist$/.test(error.message)
      ? error.message
      : undefined;

  try {
    const result = await client.query(
      `SELECT current_database() AS database_name,
              current_schema() AS schema_name,
              current_user AS database_user,
              current_schemas(TRUE) AS search_path_schemas,
              to_regclass('public.api_rate_limits')::text AS public_rate_limit_table,
              to_regclass('api_rate_limits')::text AS search_path_rate_limit_table`,
    );
    const row = result.rows[0];
    console.error("Rate-limit database diagnostics.", {
      ...(code ? { code } : {}),
      ...(message ? { message } : {}),
      database: row.database_name,
      schema: row.schema_name,
      databaseUser: maskDatabaseUser(String(row.database_user)),
      searchPathSchemas: row.search_path_schemas,
      publicRateLimitTable: row.public_rate_limit_table,
      searchPathRateLimitTable: row.search_path_rate_limit_table,
    });
  } catch (diagnosticError) {
    const diagnosticCode =
      typeof diagnosticError === "object" &&
      diagnosticError !== null &&
      "code" in diagnosticError
        ? String(diagnosticError.code)
        : undefined;
    console.error("Rate-limit database diagnostics unavailable.", {
      ...(code ? { rateLimitErrorCode: code } : {}),
      ...(diagnosticCode ? { diagnosticsErrorCode: diagnosticCode } : {}),
      errorName:
        diagnosticError instanceof Error
          ? diagnosticError.name
          : "UnknownError",
    });
  }
}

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
  const client = await getPool().connect();
  try {
    try {
      const result = await client.query(
        `INSERT INTO public.api_rate_limits AS rate_limit
           (key_hash,window_started_at,request_count,expires_at)
         VALUES ($1,NOW(),1,NOW() + ($2::int * INTERVAL '1 second'))
         ON CONFLICT (key_hash) DO UPDATE SET
           request_count = CASE
             WHEN rate_limit.window_started_at <= NOW() - ($2::int * INTERVAL '1 second') THEN 1
             ELSE rate_limit.request_count + 1
           END,
           window_started_at = CASE
             WHEN rate_limit.window_started_at <= NOW() - ($2::int * INTERVAL '1 second') THEN NOW()
             ELSE rate_limit.window_started_at
           END,
           expires_at = CASE
             WHEN rate_limit.window_started_at <= NOW() - ($2::int * INTERVAL '1 second')
               THEN NOW() + ($2::int * INTERVAL '1 second')
             ELSE rate_limit.expires_at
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
    } catch (error) {
      await logRateLimitDatabaseDiagnostics(client, error);
      throw error;
    }
  } finally {
    client.release();
  }
}
