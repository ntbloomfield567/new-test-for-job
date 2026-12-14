import { NextRequest, NextResponse } from "next/server";
import { clearAdminCookie, requireAdminApi } from "@/lib/auth";
import { isSameOriginRequest } from "@/lib/request-security";

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const response = NextResponse.json({ ok: true });
  clearAdminCookie(response);
  return response;
}
