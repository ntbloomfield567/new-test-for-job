import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const COOKIE_NAME = "assessment_admin";
const CANDIDATE_COOKIE = "assessment_candidate";

function secret(name: "JWT_SECRET" | "COOKIE_SECRET") {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not configured`);
  return new TextEncoder().encode(value);
}

export async function createAdminToken(adminId: string) {
  return new SignJWT({ sub: adminId, role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(secret("JWT_SECRET"));
}

export async function verifyAdminToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, secret("JWT_SECRET"));
    return payload.role === "admin" ? payload : null;
  } catch {
    return null;
  }
}

export async function getAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyAdminToken(token);
}

export async function requireAdminApi() {
  const admin = await getAdmin();
  return admin
    ? { admin }
    : { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
}

export function setAdminCookie(response: NextResponse, token: string) {
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
}

export function clearAdminCookie(response: NextResponse) {
  response.cookies.set(COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export async function createCandidateToken(sessionId: string) {
  return new SignJWT({ sub: sessionId, role: "candidate" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("2h")
    .sign(secret("COOKIE_SECRET"));
}

export async function getCandidateSessionId() {
  const cookieStore = await cookies();
  const token = cookieStore.get(CANDIDATE_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret("COOKIE_SECRET"));
    return payload.role === "candidate" ? String(payload.sub) : null;
  } catch {
    return null;
  }
}

export function setCandidateCookie(response: NextResponse, token: string) {
  response.cookies.set(CANDIDATE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 2,
  });
}
