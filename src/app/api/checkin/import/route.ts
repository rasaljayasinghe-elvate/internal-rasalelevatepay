import { NextResponse } from "next/server";
import {
  authorizeCheckinImport,
  getCheckinAccess,
} from "@/lib/checkin/auth";
import { parseGuestCsv } from "@/lib/checkin/csv";
import { upsertGuests, type GuestUpsert } from "@/lib/checkin/guests";
import { databaseErrorMessage } from "@/lib/db";

/**
 * CSV (session) or JSON (Bearer CHECKIN_IMPORT_TOKEN) guest upsert.
 * Never clears existing check-ins.
 *
 * JSON body: { guests: [{ code, name, company?, confirmed? }] }
 * or { rows: [...] } / bare array.
 */
export async function POST(req: Request) {
  const tokenOk = authorizeCheckinImport(req);
  const session = await getCheckinAccess();
  if (!tokenOk && !session.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const contentType = req.headers.get("content-type") ?? "";
    let rows: GuestUpsert[] = [];

    if (contentType.includes("text/csv") || contentType.includes("application/csv")) {
      const text = await req.text();
      rows = parseGuestCsv(text);
    } else if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (file instanceof File) {
        rows = parseGuestCsv(await file.text());
      } else if (typeof form.get("csv") === "string") {
        rows = parseGuestCsv(String(form.get("csv")));
      }
    } else {
      const body = await req.json().catch(() => null);
      if (typeof body === "string") {
        rows = parseGuestCsv(body);
      } else if (Array.isArray(body)) {
        rows = normalizeJsonRows(body);
      } else if (body && typeof body === "object") {
        const obj = body as { guests?: unknown; rows?: unknown; csv?: string };
        if (typeof obj.csv === "string") {
          rows = parseGuestCsv(obj.csv);
        } else if (Array.isArray(obj.guests)) {
          rows = normalizeJsonRows(obj.guests);
        } else if (Array.isArray(obj.rows)) {
          rows = normalizeJsonRows(obj.rows);
        }
      }
    }

    if (rows.length === 0) {
      return NextResponse.json(
        { error: "No guest rows found. Send CSV or JSON { guests: [...] }." },
        { status: 400 },
      );
    }

    const result = await upsertGuests(rows);
    return NextResponse.json({ ok: true, upserted: result.upserted });
  } catch (err) {
    return NextResponse.json({ error: databaseErrorMessage(err) }, { status: 500 });
  }
}

function normalizeJsonRows(items: unknown[]): GuestUpsert[] {
  const out: GuestUpsert[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const code = String(row.code ?? "").trim();
    const name = String(row.name ?? "").trim();
    if (!code || !name) continue;
    const company =
      row.company == null || row.company === ""
        ? null
        : String(row.company);
    const confirmed =
      row.confirmed === true ||
      row.confirmed === "Yes" ||
      row.confirmed === "yes" ||
      row.confirmed === 1 ||
      row.confirmed === "1";
    out.push({ code, name, company, confirmed });
  }
  return out;
}
