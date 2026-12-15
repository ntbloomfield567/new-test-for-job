import fs from "node:fs";
import path from "node:path";
import { loadStandaloneEnv, safeErrorMessage } from "./load-env";

async function main() {
  const envFileArgument = process.argv.find((argument) =>
    argument.startsWith("--env-file="),
  );
  const envFilePath = envFileArgument?.slice("--env-file=".length);
  if (envFileArgument && !envFilePath) {
    throw new Error("Provide a path with --env-file=.");
  }
  loadStandaloneEnv(["DATABASE_URL"], envFilePath || ".env.local", Boolean(envFilePath));
  const { getPool } = await import("../lib/db");
  const pool = getPool();
  try {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not configured.");
    const databaseUrl = new URL(connectionString);
    const databaseName = decodeURIComponent(databaseUrl.pathname.replace(/^\/+/, ""));
    const sql = fs.readFileSync(
      path.join(process.cwd(), "database/migrations/001_api_rate_limits.sql"),
      "utf8",
    );
    await pool.query(sql);
    const result = await pool.query(
      `SELECT to_regclass('public.api_rate_limits') AS table_name`,
    );
    if (!result.rows[0].table_name) {
      throw new Error("Rate-limit migration did not create its table.");
    }
    console.log(
      `Additive rate-limit migration applied and verified on ${databaseUrl.hostname}/${databaseName}.`,
    );
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`Rate-limit migration failed: ${safeErrorMessage(error)}`);
  process.exitCode = 1;
});
