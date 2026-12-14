import bcrypt from "bcryptjs";
import { passwordPrompt, question, validateAdminPassword } from "./admin-prompts";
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

  const allowLocalShortPassword = process.argv.includes("--allow-local-short-password");
  if (
    allowLocalShortPassword &&
    (process.env.NODE_ENV !== "development" || envFilePath?.toLowerCase().includes("production"))
  ) {
    throw new Error("The short-password option requires NODE_ENV=development.");
  }

  const username = await question("Admin username to reset: ");
  if (!username) throw new Error("Admin username is required.");

  const password = await passwordPrompt("New admin password (hidden): ");
  const confirmation = await passwordPrompt("Confirm new admin password (hidden): ");
  validateAdminPassword(password, allowLocalShortPassword ? 10 : 12);
  if (password !== confirmation) {
    throw new Error("Passwords do not match.");
  }

  const { getPool, withTransaction } = await import("../lib/db");
  const pool = getPool();
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    await withTransaction(async (client) => {
      const result = await client.query(
        `UPDATE admins
         SET password_hash = $1
         WHERE username = $2 AND is_active = TRUE
         RETURNING password_hash`,
        [passwordHash, username],
      );
      if (result.rowCount !== 1) {
        throw new Error("No active administrator found with that username.");
      }
      if (!(await bcrypt.compare(password, result.rows[0].password_hash))) {
        throw new Error("Stored password hash verification failed.");
      }
    });
    console.log("Admin password updated; stored hash verified.");
    if (allowLocalShortPassword) {
      console.warn("Development-only password: change it before any public or production deployment.");
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`Admin password reset failed: ${safeErrorMessage(error)}`);
  process.exitCode = 1;
});
