import { cookies } from "next/headers";
import { getSessionUser } from "@/auth";
import {
  authorizeCheckinImport,
  checkinConfigured,
  checkinCookieOptions,
  checkinDoorSecret,
  checkinImportToken,
  CHECKIN_COOKIE,
  CHECKIN_MAX_AGE_SECONDS,
  createCheckinToken,
  readCheckinFromCookieHeader,
  verifyCheckinPassword,
  verifyCheckinToken,
} from "./session-token";

export {
  authorizeCheckinImport,
  checkinConfigured,
  checkinCookieOptions,
  checkinDoorSecret,
  checkinImportToken,
  CHECKIN_COOKIE,
  CHECKIN_MAX_AGE_SECONDS,
  createCheckinToken,
  readCheckinFromCookieHeader,
  verifyCheckinPassword,
  verifyCheckinToken,
};

/** Usher door session OR Control Centre operator session. */
export async function getCheckinAccess(): Promise<
  { ok: true; via: "usher" | "operator" } | { ok: false }
> {
  const jar = await cookies();
  if (verifyCheckinToken(jar.get(CHECKIN_COOKIE)?.value)) {
    return { ok: true, via: "usher" };
  }
  const operator = await getSessionUser();
  if (operator) return { ok: true, via: "operator" };
  return { ok: false };
}

export async function requireCheckinAccess(): Promise<{ via: "usher" | "operator" }> {
  const access = await getCheckinAccess();
  if (!access.ok) throw new Error("Check-in access required.");
  return { via: access.via };
}
