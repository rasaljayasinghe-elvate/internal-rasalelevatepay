import { NextResponse } from "next/server";
import { getSessionUser } from "@/auth";
import { syncDubAttribution } from "@/lib/dub";

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "operator") {
    return NextResponse.json({ error: "Only operators can sync attribution." }, { status: 403 });
  }

  const result = await syncDubAttribution();
  return NextResponse.json(result);
}
