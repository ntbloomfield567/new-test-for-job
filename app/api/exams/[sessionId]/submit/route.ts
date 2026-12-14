import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { getCandidateSessionId } from "@/lib/auth";
import { finalizeExam } from "@/lib/exam";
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
    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const exam = await client.query(
        `SELECT status,expires_at FROM exam_sessions WHERE id=$1 FOR UPDATE`,
        [sessionId],
      );
      if (!exam.rows.length) throw new Error("NOT_FOUND");
      if (exam.rows[0].status === "submitted" || exam.rows[0].status === "expired") {
        await client.query("COMMIT");
        return NextResponse.json({
          submitted: true,
          expired: exam.rows[0].status === "expired",
        });
      }
      if (exam.rows[0].status !== "in_progress" || !exam.rows[0].expires_at) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "Assessment is not active" }, { status: 409 });
      }
      const finalized = await finalizeExam(sessionId, client);
      await client.query("COMMIT");
      return NextResponse.json({
        submitted: true,
        expired: finalized.status === "expired",
      });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    if (String(error).includes("NOT_FOUND")) return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    return NextResponse.json({ error: "Submission could not be completed" }, { status: 500 });
  }
}
