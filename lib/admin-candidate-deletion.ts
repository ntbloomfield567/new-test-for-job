import type { PoolClient } from "pg";

export class CandidateNotFoundError extends Error {
  constructor() {
    super("Candidate not found.");
    this.name = "CandidateNotFoundError";
  }
}

export async function deleteCandidateInTransaction(
  client: PoolClient,
  candidateId: string,
  adminId: string,
): Promise<void> {
  const candidate = await client.query(
    `SELECT id FROM candidates WHERE id=$1 FOR UPDATE`,
    [candidateId],
  );
  if (!candidate.rowCount) throw new CandidateNotFoundError();

  const sessions = await client.query(
    `SELECT id FROM exam_sessions WHERE candidate_id=$1 FOR UPDATE`,
    [candidateId],
  );
  const sessionIds = sessions.rows.map((row: { id: string }) => row.id);

  if (sessionIds.length > 0) {
    await client.query(
      `DELETE FROM candidate_answers WHERE exam_session_id=ANY($1::uuid[])`,
      [sessionIds],
    );
    await client.query(
      `DELETE FROM exam_session_questions WHERE exam_session_id=ANY($1::uuid[])`,
      [sessionIds],
    );
    await client.query(
      `DELETE FROM results WHERE exam_session_id=ANY($1::uuid[])`,
      [sessionIds],
    );
  }

  await client.query(`DELETE FROM exam_sessions WHERE candidate_id=$1`, [candidateId]);
  const deleted = await client.query(
    `DELETE FROM candidates WHERE id=$1 RETURNING id`,
    [candidateId],
  );
  if (deleted.rowCount !== 1) throw new CandidateNotFoundError();

  await client.query(
    `INSERT INTO public.admin_audit_log (admin_id,deleted_candidate_id,deleted_at)
     VALUES ($1,$2,clock_timestamp())`,
    [adminId, candidateId],
  );
}
