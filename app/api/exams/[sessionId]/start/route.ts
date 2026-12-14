import { NextRequest, NextResponse } from "next/server";
import { withTransaction } from "@/lib/db";
import { getCandidateSessionId } from "@/lib/auth";
import { isSameOriginRequest } from "@/lib/request-security";

export async function POST(request: NextRequest, context: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await context.params;
  if ((await getCandidateSessionId()) !== sessionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const result = await withTransaction(async (client) => {
      const exam = await client.query(
        `SELECT id,status,duration_minutes FROM exam_sessions WHERE id=$1 FOR UPDATE`,
        [sessionId],
      );
      if (!exam.rows.length) throw new Error("NOT_FOUND");
      if (exam.rows[0].status !== "not_started") return exam.rows[0];

      const countRow = await client.query(
        `SELECT value FROM application_settings WHERE key='question_count'`,
      );
      const count = Math.min(30, Math.max(1, Number(countRow.rows[0]?.value ?? "30")));
      const questions = await client.query(
        `SELECT id FROM questions WHERE is_active=TRUE ORDER BY RANDOM() LIMIT $1`,
        [count],
      );
      for (let i = 0; i < questions.rows.length; i++) {
        await client.query(
          `INSERT INTO exam_session_questions (exam_session_id,question_id,position) VALUES ($1,$2,$3)`,
          [sessionId, questions.rows[i].id, i + 1],
        );
      }
      const started = await client.query(
        `UPDATE exam_sessions
         SET status='in_progress',started_at=NOW(),
             expires_at=NOW() + (duration_minutes * interval '1 minute')
         WHERE id=$1
         RETURNING started_at,expires_at,status,duration_minutes`,
        [sessionId],
      );
      return started.rows[0];
    });
    return NextResponse.json(result);
  } catch (error) {
    if (String(error) === "Error: NOT_FOUND") {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Could not start exam" }, { status: 500 });
  }
}
