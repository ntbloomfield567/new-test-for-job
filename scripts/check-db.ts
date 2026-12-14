import { loadStandaloneEnv, missingApplicationEnv, safeErrorMessage } from "./load-env";

async function main() {
  loadStandaloneEnv();
  const missing = missingApplicationEnv();
  if (missing.length > 0) {
    throw new Error(`Missing required application environment variables: ${missing.join(", ")}`);
  }
  const { getPool } = await import("../lib/db");
  const pool = getPool();
  try {
    const result = await pool.query("SELECT NOW() AS database_time;");
    console.log("Neon PostgreSQL connection succeeded.");
    console.log(`Database time: ${new Date(result.rows[0].database_time).toISOString()}`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`Database connection check failed: ${safeErrorMessage(error)}`);
  process.exitCode = 1;
});
