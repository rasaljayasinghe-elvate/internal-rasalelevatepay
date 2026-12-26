import { NextResponse } from "next/server";
import { getCheckinAccess } from "@/lib/checkin/auth";
import { listGuests, toPublicGuest } from "@/lib/checkin/guests";
import { databaseErrorMessage } from "@/lib/db";

export async function GET(req: Request) {
  const access = await getCheckinAccess();
  if (!access.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const url = new URL(req.url);
    const search = url.searchParams.get("q") ?? undefined;
    const guests = await listGuests(search);
    return NextResponse.json({ guests: guests.map(toPublicGuest) });
  } catch (err) {
    return NextResponse.json({ error: databaseErrorMessage(err) }, { status: 500 });
  }
}
