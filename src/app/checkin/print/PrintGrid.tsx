"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import type { GuestPublic } from "@/lib/checkin/types";
import { guestQrUrl } from "@/lib/checkin/event";

export default function PrintGrid({
  guests,
  eventName,
  eventDate,
}: {
  guests: GuestPublic[];
  eventName: string;
  eventDate: string;
  pathFor?: (code: string) => string;
}) {
  const [urls, setUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    async function run() {
      const origin = window.location.origin;
      const next: Record<string, string> = {};
      for (const g of guests) {
        next[g.code] = await QRCode.toDataURL(guestQrUrl(origin, g.code), {
          width: 280,
          margin: 1,
          errorCorrectionLevel: "M",
        });
      }
      if (!cancelled) setUrls(next);
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [guests]);

  return (
    <>
      <div className="flex gap-3 px-6 py-3 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white"
        >
          Print
        </button>
        <a href="/checkin" className="rounded-lg border px-4 py-2 text-sm font-medium">
          Back to door
        </a>
      </div>
      <div className="grid grid-cols-2 gap-4 p-4 md:grid-cols-3 print:grid-cols-3 print:gap-3">
        {guests.map((g) => (
          <article
            key={g.code}
            className="break-inside-avoid rounded-lg border border-neutral-200 p-3 text-center"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={urls[g.code] ?? ""}
              alt={`QR ${g.code}`}
              className="mx-auto size-40 bg-neutral-50"
            />
            <p className="mt-2 text-sm font-bold leading-tight">{g.name}</p>
            <p className="font-mono text-xs text-brand">{g.code}</p>
            <p className="mt-1 text-[10px] text-navy-700">{eventName}</p>
            <p className="text-[10px] text-navy-700">{eventDate}</p>
          </article>
        ))}
      </div>
    </>
  );
}
