import { NextResponse } from "next/server";
import { getCheckinAccess, checkinConfigured } from "@/lib/checkin/auth";

export async function GET() {
  const access = await getCheckinAccess();
  return NextResponse.json({
    authenticated: access.ok,
    via: access.ok ? access.via : null,
    configured: checkinConfigured(),
  });
}
