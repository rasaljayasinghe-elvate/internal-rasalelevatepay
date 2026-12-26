import { NextResponse } from "next/server";
import { getCheckinAccess } from "@/lib/checkin/auth";
import { addWalkIn, toPublicGuest } from "@/lib/checkin/guests";
import { databaseErrorMessage } from "@/lib/db";

export async function POST(req: Request) {
  const access = await getCheckinAccess();
  if (!access.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json().catch(() => null)) as {
      name?: string;
      company?: string;
    } | null;
    const name = body?.name?.trim() ?? "";
    if (!name) {
      return NextResponse.json({ error: "Name is required." }, { status: 400 });
    }
    const guest = await addWalkIn(name, body?.company);
    return NextResponse.json({ guest: toPublicGuest(guest) }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: databaseErrorMessage(err) }, { status: 500 });
  }
}
