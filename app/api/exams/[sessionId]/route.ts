import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { getCandidateSessionId } from "@/lib/auth";

export async function GET(_request: NextRequest, context: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await context.params;
  const authorized = await getCandidateSessionId();
  if (authorized !== sessionId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const pool = getPool();
  const session = await pool.query(
    `SELECT es.status,es.started_at,es.expires_at,es.submitted_at,c.full_name
     FROM exam_sessions es JOIN candidates c ON c.id=es.candidate_id WHERE es.id=$1`,
    [sessionId],
  );
  if (!session.rows.length) return NextResponse.json({ error: "Exam not found" }, { status: 404 });

  const questions = await pool.query(
    `SELECT esq.position,q.id,q.question_text,q.options,
            EXISTS(SELECT 1 FROM candidate_answers ca WHERE ca.exam_session_id=$1 AND ca.question_id=q.id) AS visited,
            (SELECT ca.selected_option_index FROM candidate_answers ca WHERE ca.exam_session_id=$1 AND ca.question_id=q.id) AS selected_option
     FROM exam_session_questions esq
     JOIN questions q ON q.id=esq.question_id
     WHERE esq.exam_session_id=$1
     ORDER BY esq.position`,
    [sessionId],
  );

  return NextResponse.json({
    status: session.rows[0].status,
    candidateName: session.rows[0].full_name,
    startedAt: session.rows[0].started_at,
    expiresAt: session.rows[0].expires_at,
    submittedAt: session.rows[0].submitted_at,
    questions: questions.rows.map((row) => ({
      id: row.id,
      position: row.position,
      text: row.question_text,
      options: row.options,
      selectedOption: row.selected_option,
    })),
  });
}
