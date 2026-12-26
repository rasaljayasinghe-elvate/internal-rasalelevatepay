import { NextResponse } from "next/server";
import { getCheckinAccess } from "@/lib/checkin/auth";
import { getStats } from "@/lib/checkin/guests";
import { databaseErrorMessage } from "@/lib/db";

export async function GET() {
  const access = await getCheckinAccess();
  if (!access.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const stats = await getStats();
    return NextResponse.json({ stats });
  } catch (err) {
    return NextResponse.json({ error: databaseErrorMessage(err) }, { status: 500 });
  }
}
