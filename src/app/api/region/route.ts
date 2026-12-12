import { NextResponse } from "next/server";
import { getSessionUser } from "@/auth";
import { ALL_REGIONS, REGION_COOKIE } from "@/lib/regions";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as { regionId?: string } | null;
  const regionId = body?.regionId?.trim() || ALL_REGIONS;

  const res = NextResponse.json({ ok: true, regionId });
  res.cookies.set(REGION_COOKIE, regionId, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
