import { loadStandaloneEnv, missingApplicationEnv, safeErrorMessage } from "./load-env";

async function main() {
  const envFileArgument = process.argv.find((argument) =>
    argument.startsWith("--env-file="),
  );
  const envFilePath = envFileArgument?.slice("--env-file=".length);
  if (envFileArgument && !envFilePath) {
    throw new Error("Provide a path with --env-file=.");
  }
  loadStandaloneEnv(["DATABASE_URL"], envFilePath || ".env.local", Boolean(envFilePath));
  const missing = missingApplicationEnv();
  if (missing.length > 0) {
    console.warn(
      `Application environment variables missing (presence only): ${missing.join(", ")}`,
    );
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
