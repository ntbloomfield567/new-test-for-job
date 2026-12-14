import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { requireAdminApi } from "@/lib/auth";

export async function GET() {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const pool = getPool();
  const rows = await pool.query(`
    SELECT c.full_name,c.job_role,c.job_experience,es.started_at,es.submitted_at,es.status,
           r.total_questions,r.correct_answers,r.wrong_answers,r.unanswered,
           r.total_score,r.percentage,r.result_status
    FROM exam_sessions es
    JOIN candidates c ON c.id=es.candidate_id
    LEFT JOIN results r ON r.exam_session_id=es.id
    WHERE es.status IN ('submitted','expired') AND r.exam_session_id IS NOT NULL
    ORDER BY es.submitted_at DESC
  `);
  const headers = ["Candidate Name","Job Role","Job Experience","Started At","Submitted At","Session Status","Total Questions","Correct Answers","Wrong Answers","Unanswered","Score","Percentage","Result Status"];
  const escape = (value: unknown) => {
    const text = String(value ?? "");
    const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
    return `"${safeText.replaceAll('"', '""')}"`;
  };
  const csv = [
    headers.map(escape).join(","),
    ...rows.rows.map((row) => [
      row.full_name,row.job_role,row.job_experience,row.started_at,row.submitted_at,row.status,
      row.total_questions,row.correct_answers,row.wrong_answers,row.unanswered,
      row.total_score,row.percentage,row.result_status,
    ].map(escape).join(",")),
  ].join("\n");
  return new NextResponse(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="assessment-results.csv"' },
  });
}
