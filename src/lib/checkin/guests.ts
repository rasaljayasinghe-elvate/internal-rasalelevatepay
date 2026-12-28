import { and, asc, eq, ilike, isNotNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { normalizeLinkedinUrl, normalizePhotoUrl } from "./photo";
import type { GuestPublic, GuestUpsert } from "./types";

export type { GuestPublic, GuestUpsert };
export type EventGuest = typeof schema.eventGuests.$inferSelect;

export function toPublicGuest(g: EventGuest): GuestPublic {
  return {
    code: g.code,
    name: g.name,
    company: g.company,
    photoUrl: g.photoUrl,
    linkedinUrl: g.linkedinUrl,
    confirmed: g.confirmed,
    isWalkIn: g.isWalkIn,
    checkedInAt: g.checkedInAt ? g.checkedInAt.toISOString() : null,
  };
}

export function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export async function getGuestByCode(code: string): Promise<EventGuest | null> {
  const normalized = normalizeCode(code);
  if (!normalized) return null;
  const rows = await db
    .select()
    .from(schema.eventGuests)
    .where(eq(schema.eventGuests.code, normalized))
    .limit(1);
  return rows[0] ?? null;
}

export async function listGuests(search?: string): Promise<EventGuest[]> {
  const q = search?.trim();
  if (!q) {
    return db.select().from(schema.eventGuests).orderBy(asc(schema.eventGuests.name));
  }
  const pattern = `%${q}%`;
  return db
    .select()
    .from(schema.eventGuests)
    .where(
      or(
        ilike(schema.eventGuests.name, pattern),
        ilike(schema.eventGuests.company, pattern),
        ilike(schema.eventGuests.code, pattern),
      ),
    )
    .orderBy(asc(schema.eventGuests.name));
}

export type CheckInResult =
  | { status: "ok"; guest: EventGuest }
  | { status: "already"; guest: EventGuest }
  | { status: "unknown" };

/**
 * Atomic check-in: only the first writer wins when checked_in_at is null.
 */
export async function checkInGuest(
  code: string,
  checkedInBy: string,
): Promise<CheckInResult> {
  const normalized = normalizeCode(code);
  if (!normalized) return { status: "unknown" };

  const now = new Date();
  const updated = await db
    .update(schema.eventGuests)
    .set({
      checkedInAt: now,
      checkedInBy,
      updatedAt: now,
    })
    .where(and(eq(schema.eventGuests.code, normalized), sql`${schema.eventGuests.checkedInAt} is null`))
    .returning();

  if (updated[0]) return { status: "ok", guest: updated[0] };

  const existing = await getGuestByCode(normalized);
  if (!existing) return { status: "unknown" };
  if (existing.checkedInAt) return { status: "already", guest: existing };
  // Race lost between SELECT paths — treat as already if somehow set.
  return { status: "already", guest: existing };
}

export async function undoCheckIn(code: string): Promise<EventGuest | null> {
  const normalized = normalizeCode(code);
  const now = new Date();
  const updated = await db
    .update(schema.eventGuests)
    .set({
      checkedInAt: null,
      checkedInBy: null,
      updatedAt: now,
    })
    .where(eq(schema.eventGuests.code, normalized))
    .returning();
  return updated[0] ?? null;
}

export async function addWalkIn(name: string, company?: string | null): Promise<EventGuest> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Name is required.");

  const now = new Date();
  // Allocate next walk-in code WI-001, WI-002, …
  const existing = await db
    .select({ code: schema.eventGuests.code })
    .from(schema.eventGuests)
    .where(sql`${schema.eventGuests.code} like 'WI-%'`);
  let max = 0;
  for (const row of existing) {
    const n = Number.parseInt(row.code.slice(3), 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  const code = `WI-${String(max + 1).padStart(3, "0")}`;

  const inserted = await db
    .insert(schema.eventGuests)
    .values({
      code,
      name: trimmed,
      company: company?.trim() || null,
      confirmed: false,
      isWalkIn: true,
      checkedInAt: now,
      checkedInBy: "walk-in",
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  return inserted[0]!;
}

export type GuestPhotoUpdate = {
  photoUrl?: string | null;
  linkedinUrl?: string | null;
};

/**
 * Update guest photo / LinkedIn. Pass null to clear a field; omit to leave unchanged.
 */
export async function updateGuestMedia(
  code: string,
  patch: GuestPhotoUpdate,
): Promise<EventGuest | null> {
  const normalized = normalizeCode(code);
  if (!normalized) return null;

  const set: {
    photoUrl?: string | null;
    linkedinUrl?: string | null;
    updatedAt: Date;
  } = { updatedAt: new Date() };

  if ("photoUrl" in patch) {
    const photo = normalizePhotoUrl(patch.photoUrl);
    if (!photo.ok) throw new Error(photo.error);
    set.photoUrl = photo.value;
  }
  if ("linkedinUrl" in patch) {
    const li = normalizeLinkedinUrl(patch.linkedinUrl);
    if (!li.ok) throw new Error(li.error);
    set.linkedinUrl = li.value;
  }

  const updated = await db
    .update(schema.eventGuests)
    .set(set)
    .where(eq(schema.eventGuests.code, normalized))
    .returning();
  return updated[0] ?? null;
}

/**
 * Upsert guests by code. Never clears existing check-ins.
 * Empty incoming photo_url / linkedin_url preserves existing values on conflict.
 */
export async function upsertGuests(rows: GuestUpsert[]): Promise<{ upserted: number }> {
  let upserted = 0;
  const now = new Date();

  for (const row of rows) {
    const code = normalizeCode(row.code);
    const name = row.name.trim();
    if (!code || !name) continue;

    const confirmed = Boolean(row.confirmed);
    const company = row.company?.trim() || null;

    const photoRaw = row.photoUrl?.trim() || null;
    const linkedinRaw = row.linkedinUrl?.trim() || null;

    let photoUrl: string | null = null;
    if (photoRaw) {
      const photo = normalizePhotoUrl(photoRaw);
      if (!photo.ok) throw new Error(`${code}: ${photo.error}`);
      photoUrl = photo.value;
    }

    let linkedinUrl: string | null = null;
    if (linkedinRaw) {
      const li = normalizeLinkedinUrl(linkedinRaw);
      if (!li.ok) throw new Error(`${code}: ${li.error}`);
      linkedinUrl = li.value;
    }

    const conflictSet: {
      name: string;
      company: string | null;
      confirmed: boolean;
      updatedAt: Date;
      photoUrl?: string | null;
      linkedinUrl?: string | null;
    } = {
      name,
      company,
      confirmed,
      updatedAt: now,
      // intentionally omit checkedInAt / checkedInBy / isWalkIn
    };
    // Preserve existing photo/LinkedIn when the import row leaves them blank.
    if (photoUrl) conflictSet.photoUrl = photoUrl;
    if (linkedinUrl) conflictSet.linkedinUrl = linkedinUrl;

    await db
      .insert(schema.eventGuests)
      .values({
        code,
        name,
        company,
        photoUrl,
        linkedinUrl,
        confirmed,
        isWalkIn: false,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: schema.eventGuests.code,
        set: conflictSet,
      });
    upserted += 1;
  }

  return { upserted };
}

export async function getStats() {
  const rows = await db.select().from(schema.eventGuests);
  const total = rows.length;
  const confirmed = rows.filter((g) => g.confirmed).length;
  const checkedIn = rows.filter((g) => g.checkedInAt).length;
  const walkIns = rows.filter((g) => g.isWalkIn).length;
  const checkedInConfirmed = rows.filter((g) => g.confirmed && g.checkedInAt).length;
  return {
    total,
    confirmed,
    checkedIn,
    walkIns,
    checkedInConfirmed,
    checkedInOfConfirmed: confirmed,
    checkedInOfTotal: total,
  };
}

export async function countCheckedIn(): Promise<number> {
  const rows = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.eventGuests)
    .where(isNotNull(schema.eventGuests.checkedInAt));
  return rows[0]?.n ?? 0;
}
