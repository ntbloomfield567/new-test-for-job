import bcrypt from "bcryptjs";
import { loadStandaloneEnv, safeErrorMessage } from "./load-env";
import { passwordPrompt, question, validateAdminPassword } from "./admin-prompts";

async function main() {
  loadStandaloneEnv();
  const username = process.env.ADMIN_USERNAME || await question("Admin username: ");
  const password = process.env.ADMIN_PASSWORD || await passwordPrompt("Admin password (hidden): ");
  if (!username) throw new Error("Username is required.");
  validateAdminPassword(password);
  const { getPool } = await import("../lib/db");
  const pool = getPool();
  try {
    const hash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      `INSERT INTO admins (username,password_hash) VALUES ($1,$2)
       ON CONFLICT (username) DO NOTHING
       RETURNING id`,
      [username, hash],
    );
    if (result.rowCount !== 1) {
      throw new Error("An administrator with this username already exists; choose another username.");
    }
    console.log("Administrator created.");
  } finally {
    await pool.end();
  }
}

main().catch((error) => { console.error(`Admin setup failed: ${safeErrorMessage(error)}`); process.exitCode = 1; });
