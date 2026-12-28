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
        @keyframes checkin-pop {
          0% { transform: scale(0.72); opacity: 0; }
          60% { transform: scale(1.06); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes checkin-ring {
          0% { box-shadow: 0 0 0 0 rgba(52, 211, 153, 0.55); }
          100% { box-shadow: 0 0 0 18px rgba(52, 211, 153, 0); }
        }
        @keyframes checkin-check {
          0% { transform: scale(0); opacity: 0; }
          55% { transform: scale(1.2); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        .checkin-success-photo {
          animation: checkin-pop 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.2) both,
            checkin-ring 0.9s ease-out 0.15s both;
        }
        .checkin-success-check {
          animation: checkin-check 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.25) 0.2s both;
        }
      `}</style>
      {children}
    </div>
  );
}
