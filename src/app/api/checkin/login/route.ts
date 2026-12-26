import { NextResponse } from "next/server";
import {
  checkinConfigured,
  checkinCookieOptions,
  CHECKIN_COOKIE,
  createCheckinToken,
  verifyCheckinPassword,
} from "@/lib/checkin/auth";

export async function POST(req: Request) {
  if (!checkinConfigured()) {
    return NextResponse.json({ error: "Check-in is not configured." }, { status: 503 });
  }

  const body = (await req.json().catch(() => null)) as { password?: string } | null;
  const password = String(body?.password ?? "").trim();
  if (!verifyCheckinPassword(password)) {
    return NextResponse.json({ error: "Invalid password." }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(CHECKIN_COOKIE, createCheckinToken(), checkinCookieOptions());
  return res;
}
