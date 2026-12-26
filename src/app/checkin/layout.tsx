import type { Metadata } from "next";
import { CHECKIN_EVENT } from "@/lib/checkin/event";

export const metadata: Metadata = {
  title: `Door check-in · ${CHECKIN_EVENT.name}`,
  description: `${CHECKIN_EVENT.name} — ${CHECKIN_EVENT.dateLabel}`,
  robots: { index: false, follow: false },
};

/** Full-bleed door UI; avoids Control Centre chrome for phone ushers. */
export default function CheckinLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="checkin-root fixed inset-0 z-[80] overflow-hidden bg-[#0a0a1f] text-white">
      {children}
    </div>
  );
}
