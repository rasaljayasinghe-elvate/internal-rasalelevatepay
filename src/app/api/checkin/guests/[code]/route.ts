import { NextResponse } from "next/server";
import { getCheckinAccess } from "@/lib/checkin/auth";
import {
  checkInGuest,
  getGuestByCode,
  toPublicGuest,
  undoCheckIn,
} from "@/lib/checkin/guests";
import { databaseErrorMessage } from "@/lib/db";

type Ctx = { params: Promise<{ code: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const access = await getCheckinAccess();
  if (!access.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { code } = await ctx.params;
    const guest = await getGuestByCode(decodeURIComponent(code));
    if (!guest) {
      return NextResponse.json({ error: "Unknown guest code.", status: "unknown" }, { status: 404 });
    }
    return NextResponse.json({ guest: toPublicGuest(guest) });
  } catch (err) {
    return NextResponse.json({ error: databaseErrorMessage(err) }, { status: 500 });
  }
}

/** Confirm attendance (check in). */
export async function POST(_req: Request, ctx: Ctx) {
  const access = await getCheckinAccess();
  if (!access.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { code } = await ctx.params;
    const result = await checkInGuest(decodeURIComponent(code), access.via);
    if (result.status === "unknown") {
      return NextResponse.json({ error: "Unknown guest code.", status: "unknown" }, { status: 404 });
    }
    if (result.status === "already") {
      return NextResponse.json(
        {
          status: "already",
          guest: toPublicGuest(result.guest),
          message: `Already checked in at ${formatTime(result.guest.checkedInAt)}`,
        },
        { status: 409 },
      );
    }
    return NextResponse.json({ status: "ok", guest: toPublicGuest(result.guest) });
  } catch (err) {
    return NextResponse.json({ error: databaseErrorMessage(err) }, { status: 500 });
  }
}

/** Undo check-in. */
export async function DELETE(_req: Request, ctx: Ctx) {
  const access = await getCheckinAccess();
  if (!access.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { code } = await ctx.params;
    const guest = await undoCheckIn(decodeURIComponent(code));
    if (!guest) {
      return NextResponse.json({ error: "Unknown guest code." }, { status: 404 });
    }
    return NextResponse.json({ guest: toPublicGuest(guest) });
  } catch (err) {
    return NextResponse.json({ error: databaseErrorMessage(err) }, { status: 500 });
  }
}

function formatTime(d: Date | null): string {
  if (!d) return "—";
  return d.toLocaleTimeString("en-LK", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Colombo",
  });
}
