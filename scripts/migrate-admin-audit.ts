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
    const sql = fs.readFileSync(
      path.join(process.cwd(), "database/migrations/002_admin_candidate_deletions.sql"),
      "utf8",
    );
    await pool.query(sql);
    const result = await pool.query(
      `SELECT to_regclass('public.admin_audit_log') AS table_name`,
    );
    if (!result.rows[0].table_name) {
      throw new Error("Admin audit migration did not create its table.");
    }
    console.log("Additive admin audit migration applied and verified.");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`Admin audit migration failed: ${safeErrorMessage(error)}`);
  process.exitCode = 1;
});
