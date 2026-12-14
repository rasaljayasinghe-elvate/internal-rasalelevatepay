import { NextResponse } from "next/server";
import { getSessionUser } from "@/auth";
import { isRegionSelection, REGION_COOKIE } from "@/lib/regions";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as { regionId?: string } | null;
  const regionId = typeof body?.regionId === "string" ? body.regionId.trim() : "";
  if (!regionId || !(await isRegionSelection(regionId))) {
    return NextResponse.json({ error: "Invalid region" }, { status: 400 });
  }

  const res = NextResponse.json({ ok: true, regionId });
  res.cookies.set(REGION_COOKIE, regionId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
