/** Public event copy for Startup Social: Colombo Chapter (door check-in). */

export const CHECKIN_EVENT = {
  name: "Startup Social: Colombo Chapter",
  subtitle: "Dinner with Khalid Keenan, Co-founder & CEO of Elevate Pay",
  dateLabel: "Monday 4 January 2027",
  timeLabel: "6:30–10:00 PM",
  venue: "Headquarters by W15, Colombo",
  host: "Rasal Jayasinghe, Growth Lead",
  /** Used in QR deep links and PNG captions. */
  shortDate: "4 Jan 2027",
} as const;

export function guestQrPath(code: string): string {
  return `/checkin/c/${encodeURIComponent(code.trim().toUpperCase())}`;
}

export function guestQrUrl(origin: string, code: string): string {
  return `${origin.replace(/\/$/, "")}${guestQrPath(code)}`;
}
