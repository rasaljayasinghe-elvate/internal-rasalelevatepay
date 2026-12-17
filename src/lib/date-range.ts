import { shiftDay } from "./trends";

export const DATE_RANGE_OPTIONS = [
  { key: "7d", label: "7 days", days: 7 },
  { key: "30d", label: "30 days", days: 30 },
  { key: "90d", label: "90 days", days: 90 },
  { key: "all", label: "All time", days: null },
] as const;

export type DateRangeKey = (typeof DATE_RANGE_OPTIONS)[number]["key"];

export type DateWindow = {
  key: DateRangeKey;
  label: string;
  since: string | null;
  until: string;
  days: number | null;
};

export function parseDateRangeKey(raw: string | undefined | null): DateRangeKey {
  if (raw === "7d" || raw === "30d" || raw === "90d" || raw === "all") return raw;
  return "30d";
}

export function resolveDateWindow(
  key: DateRangeKey,
  today = new Date().toISOString().slice(0, 10),
): DateWindow {
  const option = DATE_RANGE_OPTIONS.find((o) => o.key === key) ?? DATE_RANGE_OPTIONS[1];
  return {
    key: option.key,
    label: option.label,
    since: option.days == null ? null : shiftDay(today, -(option.days - 1)),
    until: today,
    days: option.days,
  };
}

/**
 * Include a booking when its go-live / campaign window overlaps the selected
 * range. Undated bookings only appear in "All time".
 */
export function bookingInRange(
  booking: {
    goLiveDate: string | null;
    campaignStart?: string | null;
    campaignEnd?: string | null;
  },
  window: DateWindow,
): boolean {
  if (!window.since) return true;
  const start =
    booking.goLiveDate ?? booking.campaignStart ?? booking.campaignEnd ?? null;
  const end =
    booking.goLiveDate ?? booking.campaignEnd ?? booking.campaignStart ?? null;
  if (!start && !end) return false;
  const from = start ?? end!;
  const to = end ?? start!;
  return from <= window.until && to >= window.since;
}
