import { NextResponse } from "next/server";
import { checkinCookieOptions, CHECKIN_COOKIE } from "@/lib/checkin/auth";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(CHECKIN_COOKIE, "", checkinCookieOptions(0));
  return res;
}
