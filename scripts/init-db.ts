import fs from "node:fs";
import path from "node:path";
import { loadStandaloneEnv, safeErrorMessage } from "./load-env";

async function main() {
  loadStandaloneEnv();
  const { getPool } = await import("../lib/db");
  const pool = getPool();
  try {
    const sql = fs.readFileSync(path.join(process.cwd(), "database/schema.sql"), "utf8");
    await pool.query(sql);
    await pool.query(
      `INSERT INTO application_settings (key, value) VALUES
        ('question_count','30'), ('duration_minutes','25'), ('passing_percentage','60')
       ON CONFLICT (key) DO NOTHING`,
    );
    console.log("Database schema initialized.");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`Database initialization failed: ${safeErrorMessage(error)}`);
  process.exitCode = 1;
});
