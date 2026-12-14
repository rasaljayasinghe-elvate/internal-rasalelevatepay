import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "ep_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14; // 14 days

export type Role = "operator" | "reader";

export type SessionUser = {
  email: string;
  name: string | null;
  role: Role;
};

type SessionPayload = {
  email: string;
  name: string | null;
  role: Role;
  exp: number;
};

// Dynamic lookup so the build cannot copy secret values into published files.
function serverEnv(name: string): string {
  return (process.env as Record<string, string | undefined>)[name]?.trim() ?? "";
}

export function authConfigured(): boolean {
  return Boolean(serverEnv("AUTH_ALLOWED_EMAILS") && serverEnv("AUTH_SECRET") && serverEnv("AUTH_PASSWORD"));
}

function authSecret(): string {
  const secret = serverEnv("AUTH_SECRET");
  if (!secret) {
    throw new Error("AUTH_SECRET is not set");
  }
  return secret;
}

function allowedEmails(): Set<string> {
  return new Set(
    (process.env.AUTH_ALLOWED_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

function operatorEmails(): Set<string> {
  const fromEnv = (process.env.OPERATOR_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  // Everyone on the allowlist is an operator unless OPERATOR_EMAILS is set.
  if (fromEnv.length === 0) return allowedEmails();
  return new Set(fromEnv);
}

export function roleForEmail(email: string): Role {
  return operatorEmails().has(email.toLowerCase()) ? "operator" : "reader";
}

export function isAllowedEmail(email: string): boolean {
  const allowed = allowedEmails();
  if (allowed.size === 0) return false;
  return allowed.has(email.trim().toLowerCase());
}

export function verifyPassword(password: string): boolean {
  const expected = serverEnv("AUTH_PASSWORD");
  if (!expected || !password) return false;
  const a = Buffer.from(password);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function sign(body: string): string {
  return createHmac("sha256", authSecret()).update(body).digest("base64url");
}

function encodePayload(payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${sign(body)}`;
}

export function createSessionToken(user: Omit<SessionUser, "role"> & { role?: Role }): string {
  const email = user.email.trim().toLowerCase();
  const payload: SessionPayload = {
    email,
    name: user.name,
    role: user.role ?? roleForEmail(email),
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  return encodePayload(payload);
}

export function verifySessionToken(token: string | undefined | null): SessionUser | null {
  if (!token) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;

  let expected: string;
  try {
    expected = sign(body);
  } catch {
    return null;
  }

  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (!payload.email || typeof payload.exp !== "number") return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (!isAllowedEmail(payload.email)) return null;
    return {
      email: payload.email.toLowerCase(),
      name: payload.name ?? null,
      role: payload.role === "operator" || payload.role === "reader" ? payload.role : roleForEmail(payload.email),
    };
  } catch {
    return null;
  }
}

export function sessionCookieOptions(maxAge = SESSION_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

/** Lightweight cookie read for proxy.ts (Edge/Node request cookies). */
export function readSessionFromCookieHeader(cookieHeader: string | null): SessionUser | null {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`));
  if (!match) return null;
  return verifySessionToken(decodeURIComponent(match[1]));
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  return verifySessionToken(jar.get(SESSION_COOKIE)?.value);
}

export async function requireSession(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new Error("Sign in required.");
  return user;
}

/** Readers can view; only operators mutate. */
export async function requireOperator(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user || user.role !== "operator") {
    throw new Error("Only operators can do this.");
  }
  return user;
}
