import { NextResponse } from "next/server";
import { getCheckinAccess } from "@/lib/checkin/auth";
import { guestsToCsv } from "@/lib/checkin/csv";
import { listGuests } from "@/lib/checkin/guests";
import { databaseErrorMessage } from "@/lib/db";

export async function GET() {
  const access = await getCheckinAccess();
  if (!access.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const guests = await listGuests();
    const csv = guestsToCsv(guests);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="startup-social-guests.csv"',
      },
    });
  } catch (err) {
    return NextResponse.json({ error: databaseErrorMessage(err) }, { status: 500 });
  }
}
