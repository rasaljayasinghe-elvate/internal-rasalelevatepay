import { NextResponse } from "next/server";
import { getSessionUser } from "@/auth";
import { runScheduledSync } from "@/lib/scheduled-sync";

/** Operator-triggered full sync (same job as the scheduled cron). */
export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "operator") {
    return NextResponse.json({ error: "Only operators can run sync." }, { status: 403 });
  }

  const result = await runScheduledSync();
  return NextResponse.json(result);
}
