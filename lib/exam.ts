import { PoolClient } from "pg";
import { withTransaction } from "./db";

export async function finalizeExam(examSessionId: string, client?: PoolClient) {
  const work = async (tx: PoolClient) => {
    const session = await tx.query(
      `SELECT status, submitted_at, expires_at FROM exam_sessions WHERE id=$1 FOR UPDATE`,
      [examSessionId],
    );
    if (!session.rows.length) throw new Error("Exam session not found");
    if (session.rows[0].status === "submitted") return session.rows[0];

    const setting = await tx.query(
      `SELECT key,value FROM application_settings WHERE key IN ('passing_percentage')`,
    );
    const passing = Number(setting.rows.find((r) => r.key === "passing_percentage")?.value ?? "60");

    const detail = await tx.query(
      `SELECT esq.question_id, q.correct_answer_index,
              ca.selected_option_index
       FROM exam_session_questions esq
       JOIN questions q ON q.id=esq.question_id
       LEFT JOIN candidate_answers ca
         ON ca.exam_session_id=esq.exam_session_id AND ca.question_id=esq.question_id
       WHERE esq.exam_session_id=$1`,
      [examSessionId],
    );
    const total = detail.rows.length;
    let correct = 0;
    let unanswered = 0;
    for (const row of detail.rows) {
      if (row.selected_option_index == null) unanswered++;
      else if (Number(row.selected_option_index) === Number(row.correct_answer_index)) correct++;
    }
    const wrong = total - correct - unanswered;
    const percentage = total ? (correct / total) * 100 : 0;
    const submittedAt = new Date();

    await tx.query(
      `UPDATE exam_sessions
       SET status='submitted', submitted_at=$2
       WHERE id=$1`,
      [examSessionId, submittedAt],
    );
    await tx.query(
      `INSERT INTO results
       (exam_session_id,total_questions,correct_answers,wrong_answers,unanswered,total_score,percentage,result_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (exam_session_id) DO UPDATE SET
         total_questions=EXCLUDED.total_questions,
         correct_answers=EXCLUDED.correct_answers,
         wrong_answers=EXCLUDED.wrong_answers,
         unanswered=EXCLUDED.unanswered,
         total_score=EXCLUDED.total_score,
         percentage=EXCLUDED.percentage,
         result_status=EXCLUDED.result_status,
         created_at=NOW()`,
      [examSessionId, total, correct, wrong, unanswered, correct, percentage.toFixed(2), percentage >= passing ? "pass" : "fail"],
    );
    return { submitted_at: submittedAt };
  };

  if (client) return work(client);
  return withTransaction(work);
}
