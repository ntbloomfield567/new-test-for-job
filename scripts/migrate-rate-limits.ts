import fs from "node:fs";
import path from "node:path";
import { loadStandaloneEnv, safeErrorMessage } from "./load-env";

async function main() {
  loadStandaloneEnv();
  const { getPool } = await import("../lib/db");
  const pool = getPool();
  try {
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
    console.log("Additive rate-limit migration applied and verified.");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`Rate-limit migration failed: ${safeErrorMessage(error)}`);
  process.exitCode = 1;
});
