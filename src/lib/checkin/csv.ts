import type { EventGuest } from "./guests";
import type { GuestUpsert } from "./types";

function parseConfirmed(raw: string | undefined): boolean {
  const v = (raw ?? "").trim().toLowerCase();
  return v === "yes" || v === "y" || v === "true" || v === "1" || v === "confirmed";
}

/** Minimal CSV line splitter that respects double-quoted fields. */
export function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

export function parseGuestCsv(text: string): GuestUpsert[] {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const header = splitCsvLine(lines[0]!).map((h) => h.trim().toLowerCase());
  const hasHeader =
    header.includes("code") && header.includes("name");
  const start = hasHeader ? 1 : 0;
  const idx = {
    code: hasHeader ? header.indexOf("code") : 0,
    name: hasHeader ? header.indexOf("name") : 1,
    company: hasHeader ? header.indexOf("company") : 2,
    confirmed: hasHeader ? header.indexOf("confirmed") : 3,
  };

  const rows: GuestUpsert[] = [];
  for (let i = start; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]!);
    const code = (cols[idx.code] ?? "").trim();
    const name = (cols[idx.name] ?? "").trim();
    if (!code || !name) continue;
    const company =
      idx.company >= 0 ? (cols[idx.company] ?? "").trim() || null : null;
    const confirmed =
      idx.confirmed >= 0 ? parseConfirmed(cols[idx.confirmed]) : false;
    rows.push({ code, name, company, confirmed });
  }
  return rows;
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function guestsToCsv(guests: EventGuest[]): string {
  const header = [
    "code",
    "name",
    "company",
    "confirmed",
    "is_walk_in",
    "checked_in_at",
    "checked_in_by",
  ];
  const lines = [header.join(",")];
  for (const g of guests) {
    lines.push(
      [
        csvEscape(g.code),
        csvEscape(g.name),
        csvEscape(g.company ?? ""),
        g.confirmed ? "Yes" : "No",
        g.isWalkIn ? "Yes" : "No",
        g.checkedInAt ? g.checkedInAt.toISOString() : "",
        csvEscape(g.checkedInBy ?? ""),
      ].join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}
