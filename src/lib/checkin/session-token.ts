import { createHmac, timingSafeEqual } from "crypto";

export const CHECKIN_COOKIE = "ep_checkin";
export const CHECKIN_MAX_AGE_SECONDS = 60 * 60 * 16; // event day

type CheckinPayload = {
  role: "usher";
  exp: number;
};

function serverEnv(name: string): string {
  return (process.env as Record<string, string | undefined>)[name]?.trim() ?? "";
}

/**
 * Door password for ushers.
 * Read CHECKIN_DOOR_SECRET with a static process.env access so Next/Netlify
 * keep the runtime binding (dynamic env[name] alone can be undefined in
 * bundled route handlers). Short values like "1212" are allowed.
 */
export function checkinDoorSecret(): string {
  const fromEnv =
    process.env.CHECKIN_DOOR_SECRET?.trim() || serverEnv("CHECKIN_DOOR_SECRET");
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV !== "production") return "local-dev-checkin";
  return "";
}

export function checkinImportToken(): string {
  const fromEnv =
    process.env.CHECKIN_IMPORT_TOKEN?.trim() || serverEnv("CHECKIN_IMPORT_TOKEN");
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV !== "production") return "local-dev-import-token";
  return "";
}

export function checkinConfigured(): boolean {
  return Boolean(checkinDoorSecret());
}

function signingSecret(): string {
  const auth = serverEnv("AUTH_SECRET");
  if (auth) return auth;
  const door = checkinDoorSecret();
  if (door) return door;
  throw new Error("AUTH_SECRET / CHECKIN_DOOR_SECRET is not set");
}

export function verifyCheckinPassword(password: string): boolean {
  const expected = checkinDoorSecret();
  const provided = password.trim();
  if (!expected || !provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function sign(body: string): string {
  return createHmac("sha256", signingSecret()).update(body).digest("base64url");
}

export function createCheckinToken(): string {
  const payload: CheckinPayload = {
    role: "usher",
    exp: Math.floor(Date.now() / 1000) + CHECKIN_MAX_AGE_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${sign(body)}`;
}

export function verifyCheckinToken(token: string | undefined | null): boolean {
  if (!token) return false;
  const [body, signature] = token.split(".");
  if (!body || !signature) return false;
  let expected: string;
  try {
    expected = sign(body);
  } catch {
    return false;
  }
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as CheckinPayload;
    if (payload.role !== "usher") return false;
    if (typeof payload.exp !== "number") return false;
    if (payload.exp < Math.floor(Date.now() / 1000)) return false;
    return true;
  } catch {
    return false;
  }
}

export function checkinCookieOptions(maxAge = CHECKIN_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

/** Lightweight cookie read for proxy.ts (Edge/Node request cookies). */
export function readCheckinFromCookieHeader(cookieHeader: string | null): boolean {
  if (!cookieHeader) return false;
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${CHECKIN_COOKIE}=([^;]+)`));
  if (!match) return false;
  return verifyCheckinToken(decodeURIComponent(match[1]));
}

export function authorizeCheckinImport(req: Request): boolean {
  const key = checkinImportToken();
  if (!key) return false;
  const auth = req.headers.get("authorization");
  if (auth === `Bearer ${key}`) return true;
  return req.headers.get("x-api-key") === key;
}
