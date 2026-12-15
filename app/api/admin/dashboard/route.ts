import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { requireAdminApi } from "@/lib/auth";
import { finalizeExpiredExams } from "@/lib/exam";

export async function GET() {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  await finalizeExpiredExams();
  const pool = getPool();
  const stats = await pool.query(`
    SELECT
      (SELECT COUNT(*) FROM candidates)::int AS total_candidates,
      (SELECT COUNT(*) FROM exam_sessions WHERE status<> 'not_started')::int AS started,
      (SELECT COUNT(*) FROM exam_sessions WHERE status='submitted')::int AS completed,
      (SELECT COUNT(*) FROM exam_sessions
       WHERE status='expired'
          OR (status='in_progress' AND expires_at <= clock_timestamp()))::int AS expired,
      (SELECT COUNT(*) FROM exam_sessions
       WHERE status='in_progress' AND expires_at > clock_timestamp())::int AS in_progress,
      COALESCE((SELECT AVG(percentage) FROM results),0)::numeric AS average_score,
      (SELECT COUNT(*) FROM results WHERE result_status='pass')::int AS pass_count,
      (SELECT COUNT(*) FROM results WHERE result_status='fail')::int AS fail_count
  `);
  const rows = await pool.query(`
    SELECT c.id AS candidate_id,r.id AS result_id,
           c.full_name,c.job_role,c.job_experience,
           es.id,es.started_at,es.submitted_at,
           CASE WHEN es.status='in_progress' AND es.expires_at <= clock_timestamp()
                THEN 'expired' ELSE es.status END AS status,
           r.total_questions,r.correct_answers,r.wrong_answers,r.unanswered,
           r.total_score,r.percentage,r.result_status
    FROM exam_sessions es
    JOIN candidates c ON c.id=es.candidate_id
    LEFT JOIN results r ON r.exam_session_id=es.id
    ORDER BY es.created_at DESC
    LIMIT 100
  `);
  return NextResponse.json({ stats: stats.rows[0], candidates: rows.rows });
}
