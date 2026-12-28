"use client";

import { useState, useTransition } from "react";
import type { GuestPublic } from "@/lib/checkin/types";
import CheckInSuccess from "../../components/CheckInSuccess";
import GuestAvatar from "../../components/GuestAvatar";

function formatColombo(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("en-LK", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Colombo",
  });
}

export default function ConfirmPanel({ guest: initial }: { guest: GuestPublic }) {
  const [guest, setGuest] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);
  const [kind, setKind] = useState<"ok" | "warn" | "err" | null>(null);
  const [pending, startTransition] = useTransition();

  function confirm() {
    setMessage(null);
    startTransition(async () => {
      const res = await fetch(`/api/checkin/guests/${encodeURIComponent(guest.code)}`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        setKind("warn");
        setMessage(data.message ?? "Already checked in.");
        if (data.guest) setGuest(data.guest);
        return;
      }
      if (!res.ok) {
        setKind("err");
        setMessage(data.error ?? "Check-in failed.");
        return;
      }
      setKind("ok");
      setMessage("Checked in.");
      if (data.guest) setGuest(data.guest);
    });
  }

  const already = Boolean(guest.checkedInAt);

  if (kind === "ok") {
    return (
      <div className="mt-8 rounded-3xl bg-emerald-950/80 px-5 py-8">
        <CheckInSuccess guest={guest} />
        <a
          href="/checkin"
          className="mt-8 block w-full rounded-xl border border-white/20 py-3.5 text-center text-base font-medium text-white/80"
        >
          Back to scanner
        </a>
      </div>
    );
  }

  return (
    <div className="mt-8">
      <div className="rounded-2xl border border-white/15 bg-white/5 px-5 py-6">
        <div className="flex gap-4">
          <GuestAvatar name={guest.name} photoUrl={guest.photoUrl} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="font-mono text-sm tracking-wider text-[#8b8cff]">{guest.code}</p>
            <h2 className="mt-2 text-3xl font-bold leading-tight tracking-tight">{guest.name}</h2>
            {guest.company && <p className="mt-2 text-lg text-white/70">{guest.company}</p>}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <span
            className={`rounded-lg px-3 py-1.5 font-medium ${
              guest.confirmed
                ? "bg-emerald-500/25 text-emerald-200"
                : "bg-white/10 text-white/60"
            }`}
          >
            {guest.confirmed ? "Confirmed" : "Not confirmed"}
          </span>
          {guest.isWalkIn && (
            <span className="rounded-lg bg-sky-500/25 px-3 py-1.5 font-medium text-sky-200">
              Walk-in
            </span>
          )}
          {already && (
            <span className="rounded-lg bg-amber-500/25 px-3 py-1.5 font-medium text-amber-100">
              In at {formatColombo(guest.checkedInAt)}
            </span>
          )}
        </div>
      </div>

      {message && (
        <p
          role="status"
          className={`mt-4 rounded-xl px-4 py-3 text-base font-medium ${
            kind === "warn"
              ? "bg-amber-500/20 text-amber-100"
              : "bg-red-500/20 text-red-100"
          }`}
        >
          {message}
        </p>
      )}

      <button
        type="button"
        onClick={confirm}
        disabled={pending}
        className={`mt-6 w-full rounded-2xl px-4 py-5 text-xl font-bold transition disabled:opacity-50 ${
          already
            ? "border border-amber-400/50 bg-amber-500/20 text-amber-50"
            : "bg-[#3536FD] text-white hover:bg-[#2324d6]"
        }`}
      >
        {pending
          ? "Saving…"
          : already
            ? `Already checked in at ${formatColombo(guest.checkedInAt)}`
            : "Confirm attendance"}
      </button>

      <a
        href="/checkin"
        className="mt-4 block w-full rounded-xl border border-white/20 py-3.5 text-center text-base font-medium text-white/80"
      >
        Back to scanner
      </a>
    </div>
  );
}
