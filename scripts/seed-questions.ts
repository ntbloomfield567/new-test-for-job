import { ASSESSMENT_QUESTIONS } from "../lib/questions";
import { loadStandaloneEnv, safeErrorMessage } from "./load-env";
import type { PoolClient } from "pg";

async function main() {
  loadStandaloneEnv();
  if (ASSESSMENT_QUESTIONS.length !== 30) {
    throw new Error(`Expected exactly 30 supplied questions; found ${ASSESSMENT_QUESTIONS.length}.`);
  }
  const { getPool } = await import("../lib/db");
  const pool = getPool();
  let client: PoolClient | undefined;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    const seededKeys = ASSESSMENT_QUESTIONS.map((_, index) => `assessment-q-${index + 1}`);
    await client.query(
      `UPDATE questions SET is_active=FALSE WHERE source_key IS NULL OR source_key <> ALL($1::text[])`,
      [seededKeys],
    );
    for (let i = 0; i < ASSESSMENT_QUESTIONS.length; i++) {
      const item = ASSESSMENT_QUESTIONS[i];
      await client.query(
        `INSERT INTO questions (question_text, options, correct_answer_index, explanation, source_key)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (source_key) DO UPDATE SET
           question_text=EXCLUDED.question_text,
           options=EXCLUDED.options,
           correct_answer_index=EXCLUDED.correct_answer_index,
           explanation=EXCLUDED.explanation,
           is_active=TRUE`,
        [item.question, JSON.stringify(item.options), item.answer, item.explanation, `assessment-q-${i + 1}`],
      );
    }
    const storedQuestions = await client.query(
      `SELECT source_key,question_text,options,correct_answer_index,explanation,is_active
       FROM questions WHERE source_key=ANY($1::text[])`,
      [seededKeys],
    );
    if (storedQuestions.rows.length !== ASSESSMENT_QUESTIONS.length) {
      throw new Error("Stored question bank does not contain all 30 supplied questions.");
    }
    const storedByKey = new Map(storedQuestions.rows.map((row) => [row.source_key, row]));
    for (let i = 0; i < ASSESSMENT_QUESTIONS.length; i++) {
      const expected = ASSESSMENT_QUESTIONS[i];
      const stored = storedByKey.get(`assessment-q-${i + 1}`);
      if (
        !stored ||
        stored.question_text !== expected.question ||
        JSON.stringify(stored.options) !== JSON.stringify(expected.options) ||
        Number(stored.correct_answer_index) !== expected.answer ||
        stored.explanation !== expected.explanation ||
        stored.is_active !== true
      ) {
        throw new Error(`Stored question ${i + 1} does not match the supplied question bank.`);
      }
    }
    const activeCount = await client.query(
      `SELECT COUNT(*)::int AS count FROM questions WHERE is_active=TRUE`,
    );
    if (activeCount.rows[0].count !== 30) {
      throw new Error(`Expected exactly 30 active questions; found ${activeCount.rows[0].count}.`);
    }
    await client.query("COMMIT");
    console.log("Seeded and verified exactly 30 active questions.");
  } catch (error) {
    if (client) await client.query("ROLLBACK");
    throw error;
  } finally {
    if (client) client.release();
    await pool.end();
  }
}

main().catch((error) => { console.error(`Question seeding failed: ${safeErrorMessage(error)}`); process.exitCode = 1; });
