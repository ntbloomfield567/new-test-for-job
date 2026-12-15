import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCandidateSessionId, requireAdminApi } from "@/lib/auth";
import { deleteCandidateInTransaction, CandidateNotFoundError } from "@/lib/admin-candidate-deletion";
import { withTransaction } from "@/lib/db";
import { isSameOriginRequest } from "@/lib/request-security";

const uuidSchema = z.string().uuid();

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if ("response" in auth) {
    if (await getCandidateSessionId()) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return auth.response;
  }
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const candidateId = uuidSchema.safeParse(id);
  if (!candidateId.success) {
    return NextResponse.json({ error: "Invalid candidate ID" }, { status: 400 });
  }
  const adminId = uuidSchema.safeParse(auth.admin.sub);
  if (!adminId.success) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    await withTransaction((client) =>
      deleteCandidateInTransaction(client, candidateId.data, adminId.data),
    );
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (error instanceof CandidateNotFoundError) {
      return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
    }
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : undefined;
    console.error("Candidate deletion failed.", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      ...(code ? { code } : {}),
    });
    return NextResponse.json(
      { error: "Candidate could not be deleted." },
      { status: 500 },
    );
  }
}
