import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { readSessionFromCookieHeader } from "@/auth";
import { readCheckinFromCookieHeader } from "@/lib/checkin/session-token";

const PUBLIC_PATHS = ["/sign-in", "/robots.txt"];

function isPublic(pathname: string): boolean {
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return true;
  }
  // Cron and ingest use their own secrets; they must not require a browser session.
  if (pathname.startsWith("/api/cron/") || pathname.startsWith("/api/ingest/")) {
    return true;
  }
  // Door check-in has its own password gate + import token.
  if (pathname === "/checkin" || pathname.startsWith("/checkin/")) {
    return true;
  }
  if (pathname.startsWith("/api/checkin/")) {
    return true;
  }
  return false;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isPublic(pathname)) {
    return NextResponse.next();
  }

  const cookie = request.headers.get("cookie");
  const user = readSessionFromCookieHeader(cookie);
  if (user) {
    return NextResponse.next();
  }
  // Usher door session must not unlock the Control Centre.
  if (readCheckinFromCookieHeader(cookie) && pathname.startsWith("/api/checkin/")) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const signIn = new URL("/sign-in", request.url);
  signIn.searchParams.set("next", pathname);
  return NextResponse.redirect(signIn);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon.svg|apple-icon.png|favicon.ico).*)"],
};
