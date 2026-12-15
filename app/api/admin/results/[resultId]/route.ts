import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { requireAdminApi } from "@/lib/auth";

export async function GET(_request: NextRequest, context: { params: Promise<{ resultId: string }> }) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { resultId } = await context.params;
  const pool = getPool();
  const candidate = await pool.query(
    `SELECT r.*,es.candidate_id,c.full_name,c.job_role,c.job_experience,
            es.started_at,es.submitted_at
     FROM results r
     JOIN exam_sessions es ON es.id=r.exam_session_id
     JOIN candidates c ON c.id=es.candidate_id
     WHERE r.id=$1`,
    [resultId],
  );
  if (!candidate.rows.length) return NextResponse.json({ error: "Result not found" }, { status: 404 });
  const answers = await pool.query(
    `SELECT esq.position,q.question_text,q.options,q.correct_answer_index,q.explanation,
            ca.selected_option_index,
            CASE WHEN ca.selected_option_index IS NULL THEN 0
                 WHEN ca.selected_option_index=q.correct_answer_index THEN 1 ELSE 0 END AS marks
     FROM exam_session_questions esq
     JOIN questions q ON q.id=esq.question_id
     JOIN exam_sessions es ON es.id=esq.exam_session_id
     LEFT JOIN candidate_answers ca
       ON ca.exam_session_id=esq.exam_session_id AND ca.question_id=esq.question_id
     WHERE esq.exam_session_id=(SELECT exam_session_id FROM results WHERE id=$1)
     ORDER BY esq.position`,
    [resultId],
  );
  return NextResponse.json({ candidate: candidate.rows[0], responses: answers.rows });
}
