import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/lib/db";
import { getCandidateSessionId } from "@/lib/auth";
import { finalizeExam } from "@/lib/exam";
import { isSameOriginRequest } from "@/lib/request-security";

const schema = z.object({
  questionId: z.string().uuid(),
  optionIndex: z.number().int().min(0).max(3),
});

export async function POST(request: NextRequest, context: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await context.params;
  if ((await getCandidateSessionId()) !== sessionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid answer" }, { status: 400 });

  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const exam = await client.query(
      `SELECT status,expires_at,
              expires_at <= clock_timestamp() AS deadline_passed
       FROM exam_sessions WHERE id=$1 FOR UPDATE`,
      [sessionId],
    );
    if (!exam.rows.length) throw new Error("NOT_FOUND");
    if (exam.rows[0].status === "submitted" || exam.rows[0].status === "expired") {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Assessment already submitted" }, { status: 409 });
    }
    if (exam.rows[0].status !== "in_progress" || !exam.rows[0].expires_at) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Assessment is not active" }, { status: 409 });
    }
    if (exam.rows[0].deadline_passed) {
      await finalizeExam(sessionId, client);
      await client.query("COMMIT");
      return NextResponse.json({ error: "Assessment has expired" }, { status: 409 });
    }
    const belongs = await client.query(
      `SELECT 1 FROM exam_session_questions WHERE exam_session_id=$1 AND question_id=$2`,
      [sessionId, parsed.data.questionId],
    );
    if (!belongs.rows.length) throw new Error("INVALID_QUESTION");
    const saved = await client.query(
      `INSERT INTO candidate_answers (exam_session_id,question_id,selected_option_index,updated_at)
       SELECT $1,$2,$3,clock_timestamp()
       WHERE EXISTS (
         SELECT 1 FROM exam_sessions
         WHERE id=$1 AND status='in_progress' AND expires_at > clock_timestamp()
       )
       ON CONFLICT (exam_session_id,question_id) DO UPDATE
       SET selected_option_index=EXCLUDED.selected_option_index,updated_at=clock_timestamp()
       WHERE EXISTS (
         SELECT 1 FROM exam_sessions
         WHERE id=$1 AND status='in_progress' AND expires_at > clock_timestamp()
       )
       RETURNING id`,
      [sessionId, parsed.data.questionId, parsed.data.optionIndex],
    );
    if (!saved.rows.length) {
      await finalizeExam(sessionId, client);
      await client.query("COMMIT");
      return NextResponse.json({ error: "Assessment has expired" }, { status: 409 });
    }
    await client.query("COMMIT");
    return NextResponse.json({ saved: true });
  } catch (error) {
    await client.query("ROLLBACK");
    if (String(error).includes("INVALID")) return NextResponse.json({ error: "Invalid question" }, { status: 400 });
    if (String(error).includes("NOT_FOUND")) return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    return NextResponse.json({ error: "Answer could not be saved" }, { status: 500 });
  } finally {
    client.release();
  }
}
