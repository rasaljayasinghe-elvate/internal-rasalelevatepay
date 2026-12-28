/** Max size for stored guest photo data URIs (~200 KB). */
export const MAX_GUEST_PHOTO_BYTES = 200 * 1024;

const DATA_URI_PREFIXES = [
  "data:image/jpeg;base64,",
  "data:image/jpg;base64,",
  "data:image/webp;base64,",
  "data:image/png;base64,",
] as const;

export type PhotoValidation =
  | { ok: true; value: string }
  | { ok: false; error: string };

/**
 * Accept https image URLs or compressed data:image/(jpeg|webp|png);base64,… URIs.
 * Empty / null clears nothing here — callers decide whether to preserve.
 */
export function normalizePhotoUrl(raw: unknown): PhotoValidation | { ok: true; value: null } {
  if (raw == null) return { ok: true, value: null };
  const value = String(raw).trim();
  if (!value) return { ok: true, value: null };

  if (/^https:\/\//i.test(value)) {
    if (value.length > 2048) {
      return { ok: false, error: "Photo URL is too long." };
    }
    return { ok: true, value };
  }

  const lower = value.toLowerCase();
  const prefix = DATA_URI_PREFIXES.find((p) => lower.startsWith(p));
  if (!prefix) {
    return {
      ok: false,
      error:
        "photo_url must be an https:// URL or a data:image/jpeg|webp|png;base64,… URI.",
    };
  }

  const b64 = value.slice(prefix.length).replace(/\s+/g, "");
  if (!b64) {
    return { ok: false, error: "photo_url data URI is empty." };
  }
  // Approximate decoded byte length from base64.
  const approxBytes = Math.floor((b64.length * 3) / 4);
  if (approxBytes > MAX_GUEST_PHOTO_BYTES) {
    return {
      ok: false,
      error: `photo_url exceeds ${MAX_GUEST_PHOTO_BYTES / 1024} KB limit.`,
    };
  }
  // Store with canonical jpeg prefix when jpg was used.
  if (lower.startsWith("data:image/jpg;base64,")) {
    return { ok: true, value: `data:image/jpeg;base64,${b64}` };
  }
  return { ok: true, value: `${prefix}${b64}` };
}

export function normalizeLinkedinUrl(raw: unknown): { ok: true; value: string | null } | { ok: false; error: string } {
  if (raw == null) return { ok: true, value: null };
  const value = String(raw).trim();
  if (!value) return { ok: true, value: null };
  if (!/^https:\/\/(www\.)?linkedin\.com\//i.test(value) && !/^https:\/\//i.test(value)) {
    // Allow any https URL; LinkedIn-shaped preferred but not required.
    return { ok: false, error: "linkedin_url must be an https:// URL." };
  }
  if (value.length > 2048) {
    return { ok: false, error: "linkedin_url is too long." };
  }
  return { ok: true, value };
}

/** Initials for avatar fallback (up to 2 letters). */
export function guestInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}
