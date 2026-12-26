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
      <style>{`
        .checkin-scanner,
        .checkin-scanner > div,
        .checkin-scanner #checkin-qr-reader__scan_region,
        .checkin-scanner #checkin-qr-reader__scan_region > * {
          width: 100% !important;
          height: 100% !important;
          max-height: none !important;
          border: none !important;
        }
        .checkin-scanner video,
        .checkin-scanner canvas,
        .checkin-scanner img {
          width: 100% !important;
          height: 100% !important;
          object-fit: cover !important;
          border-radius: 0 !important;
        }
        .checkin-scanner #checkin-qr-reader__dashboard_section,
        .checkin-scanner #checkin-qr-reader__header_message,
        .checkin-scanner #checkin-qr-reader__dashboard_section_csr,
        .checkin-scanner #checkin-qr-reader__status_span,
        .checkin-scanner #checkin-qr-reader__header_message {
          display: none !important;
        }
      `}</style>
      {children}
    </div>
  );
}
