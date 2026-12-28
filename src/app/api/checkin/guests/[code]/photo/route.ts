import { NextResponse } from "next/server";
import { getCheckinAccess } from "@/lib/checkin/auth";
import { toPublicGuest, updateGuestMedia } from "@/lib/checkin/guests";
import { databaseErrorMessage } from "@/lib/db";

type Ctx = { params: Promise<{ code: string }> };

/**
 * PATCH { photoUrl?: string | null, linkedinUrl?: string | null }
 * Usher uploads a compressed JPEG data URI (or https URL) for the face gallery.
 */
export async function PATCH(req: Request, ctx: Ctx) {
  const access = await getCheckinAccess();
  if (!access.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { code } = await ctx.params;
    const body = (await req.json().catch(() => null)) as {
      photoUrl?: string | null;
      photo_url?: string | null;
      linkedinUrl?: string | null;
      linkedin_url?: string | null;
    } | null;

    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Expected JSON body." }, { status: 400 });
    }

    const patch: { photoUrl?: string | null; linkedinUrl?: string | null } = {};
    if ("photoUrl" in body || "photo_url" in body) {
      patch.photoUrl = body.photoUrl ?? body.photo_url ?? null;
    }
    if ("linkedinUrl" in body || "linkedin_url" in body) {
      patch.linkedinUrl = body.linkedinUrl ?? body.linkedin_url ?? null;
    }

    if (!("photoUrl" in patch) && !("linkedinUrl" in patch)) {
      return NextResponse.json(
        { error: "Provide photoUrl and/or linkedinUrl." },
        { status: 400 },
      );
    }

    const guest = await updateGuestMedia(decodeURIComponent(code), patch);
    if (!guest) {
      return NextResponse.json({ error: "Unknown guest code." }, { status: 404 });
    }
    return NextResponse.json({ guest: toPublicGuest(guest) });
  } catch (err) {
    const message = err instanceof Error ? err.message : databaseErrorMessage(err);
    const status =
      typeof message === "string" &&
      (message.includes("photo_url") ||
        message.includes("linkedin_url") ||
        message.includes("Photo") ||
        message.includes("KB"))
        ? 400
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
