"use client";

import type { GuestPublic } from "@/lib/checkin/types";
import GuestAvatar from "./GuestAvatar";

/**
 * Prominent face-forward check-in confirmation for dim dinner lighting.
 * Used by Scan sheet and Gallery tap-to-check-in.
 */
export default function CheckInSuccess({
  guest,
  subtitle = "Checked in",
}: {
  guest: GuestPublic;
  subtitle?: string;
}) {
  return (
    <div className="checkin-success flex flex-col items-center text-center">
      <div className="checkin-success-photo relative mb-4">
        <GuestAvatar
          name={guest.name}
          photoUrl={guest.photoUrl}
          size="xl"
          ring
          className="!rounded-full"
        />
        <span
          className="checkin-success-check absolute -bottom-1 -right-1 flex size-11 items-center justify-center rounded-full bg-emerald-500 text-xl font-bold text-white shadow-lg"
          aria-hidden
        >
          ✓
        </span>
      </div>
      <p className="text-sm font-semibold uppercase tracking-wider text-emerald-300/90">
        {subtitle}
      </p>
      <h2 className="mt-2 text-[1.75rem] font-bold leading-tight tracking-tight text-white sm:text-3xl">
        {guest.name}
      </h2>
      {guest.company && (
        <p className="mt-1.5 max-w-sm text-base leading-snug text-white/70">
          {guest.company}
        </p>
      )}
      <p className="mt-2 font-mono text-xs tracking-wider text-[#8b8cff]">
        {guest.code}
        {guest.confirmed ? " · Confirmed" : ""}
      </p>
    </div>
  );
}
