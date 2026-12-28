"use client";

import { useMemo, useState, useTransition } from "react";
import type { GuestPublic } from "@/lib/checkin/types";
import CheckInSuccess from "../components/CheckInSuccess";
import GuestAvatar from "../components/GuestAvatar";
import PhotoPickerButton from "../components/PhotoPickerButton";

type StatusFilter = "all" | "waiting" | "in";

function haptic(kind: "success" | "warn" | "error" | "light" = "light") {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      const pattern =
        kind === "success"
          ? [12, 40, 18]
          : kind === "warn"
            ? [30]
            : kind === "error"
              ? [40, 30, 40]
              : [10];
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore
  }
}

function formatColombo(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("en-LK", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Colombo",
  });
}

export default function GalleryTab({
  guests,
  onChanged,
  loading,
}: {
  guests: GuestPublic[];
  onChanged: () => void;
  loading: boolean;
}) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [selected, setSelected] = useState<GuestPublic | null>(null);
  const [successGuest, setSuccessGuest] = useState<GuestPublic | null>(null);
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return [...guests]
      .filter((g) => {
        if (status === "waiting" && g.checkedInAt) return false;
        if (status === "in" && !g.checkedInAt) return false;
        if (!needle) return true;
        return (
          g.name.toLowerCase().includes(needle) ||
          (g.company ?? "").toLowerCase().includes(needle) ||
          g.code.toLowerCase().includes(needle)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [guests, q, status]);

  function checkIn(guest: GuestPublic) {
    if (guest.checkedInAt) {
      setSelected(guest);
      return;
    }
    startTransition(async () => {
      const res = await fetch(`/api/checkin/guests/${encodeURIComponent(guest.code)}`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        haptic("warn");
        setSelected(data.guest ?? guest);
        onChanged();
        return;
      }
      if (!res.ok) {
        haptic("error");
        window.alert(data.error ?? "Check-in failed");
        return;
      }
      const next = (data.guest as GuestPublic) ?? { ...guest, checkedInAt: new Date().toISOString() };
      setSelected(null);
      setSuccessGuest(next);
      haptic("success");
      onChanged();
      setTimeout(() => setSuccessGuest(null), 1800);
    });
  }

  return (
    <div className="space-y-3 pb-4 pt-1">
      <div className="sticky top-0 z-10 -mx-4 space-y-2 border-b border-white/10 bg-[#0a0a1f]/95 px-4 pb-3 pt-1 backdrop-blur">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name or company…"
          className="min-h-12 w-full rounded-xl border border-white/20 bg-white/10 px-4 text-base outline-none focus:border-[#3536FD]"
        />
        <div className="flex gap-1.5">
          {(
            [
              ["all", "All"],
              ["waiting", "Waiting"],
              ["in", "Checked in"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setStatus(id)}
              className={`min-h-10 flex-1 rounded-xl px-2 text-xs font-semibold sm:text-sm ${
                status === id
                  ? "bg-[#3536FD] text-white"
                  : "bg-white/10 text-white/65"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-xs text-white/40">
          {filtered.length} faces{loading ? " · refreshing…" : ""}
          {pending ? " · saving…" : ""}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {filtered.map((g) => {
          const inAt = Boolean(g.checkedInAt);
          return (
            <article
              key={g.code}
              className={`overflow-hidden rounded-2xl border ${
                inAt
                  ? "border-emerald-500/30 bg-emerald-500/10"
                  : "border-white/10 bg-white/[0.04]"
              }`}
            >
              <button
                type="button"
                onClick={() => setSelected(g)}
                className="block w-full text-left"
              >
                <div className="relative aspect-square w-full overflow-hidden bg-black/30">
                  <GuestAvatar
                    name={g.name}
                    photoUrl={g.photoUrl}
                    size="lg"
                    className="!size-full !rounded-none !text-4xl"
                  />
                  <span
                    className={`absolute left-2 top-2 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      inAt
                        ? "bg-emerald-500 text-white"
                        : "bg-black/55 text-white/90 backdrop-blur"
                    }`}
                  >
                    {inAt ? "Checked in" : "Waiting"}
                  </span>
                </div>
                <div className="space-y-0.5 px-2.5 py-2.5">
                  <p className="truncate text-sm font-semibold leading-tight">{g.name}</p>
                  <p className="truncate text-xs text-white/55">{g.company || "—"}</p>
                </div>
              </button>
              <div className="flex items-center gap-1.5 px-2.5 pb-2.5">
                {g.linkedinUrl && (
                  <a
                    href={g.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="flex size-8 items-center justify-center rounded-lg bg-[#0a66c2]/30 text-[#70b5f9]"
                    aria-label={`LinkedIn for ${g.name}`}
                    title="LinkedIn"
                  >
                    <LinkedInIcon />
                  </a>
                )}
                <div className="ml-auto">
                  <PhotoPickerButton
                    code={g.code}
                    hasPhoto={Boolean(g.photoUrl)}
                    onSaved={onChanged}
                    compact
                  />
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <p className="rounded-xl bg-white/5 px-4 py-8 text-center text-sm text-white/50">
          No guests match this search.
        </p>
      )}

      {selected && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end">
          <button
            type="button"
            aria-label="Dismiss"
            className="absolute inset-0 bg-black/60"
            onClick={() => setSelected(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative mx-auto w-full max-w-xl rounded-t-3xl bg-[#12122a] px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 shadow-2xl"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/25" />
            <div className="mb-4 flex gap-4">
              <GuestAvatar
                name={selected.name}
                photoUrl={selected.photoUrl}
                size="lg"
              />
              <div className="min-w-0 flex-1">
                <p className="font-mono text-xs tracking-wider text-[#8b8cff]">
                  {selected.code}
                  {selected.confirmed ? " · Confirmed" : ""}
                </p>
                <h2 className="mt-1 text-2xl font-bold leading-tight">{selected.name}</h2>
                {selected.company && (
                  <p className="mt-1 text-base text-white/65">{selected.company}</p>
                )}
                {selected.checkedInAt && (
                  <p className="mt-2 text-sm text-amber-200">
                    In at {formatColombo(selected.checkedInAt)}
                  </p>
                )}
              </div>
            </div>
            <div className="mb-3 flex flex-wrap gap-2">
              <PhotoPickerButton
                code={selected.code}
                hasPhoto={Boolean(selected.photoUrl)}
                onSaved={() => {
                  onChanged();
                  setSelected(null);
                }}
              />
              {selected.linkedinUrl && (
                <a
                  href={selected.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-10 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3 text-sm font-semibold"
                >
                  <LinkedInIcon /> LinkedIn
                </a>
              )}
            </div>
            {!selected.checkedInAt ? (
              <button
                type="button"
                onClick={() => checkIn(selected)}
                disabled={pending}
                className="mb-3 flex min-h-14 w-full items-center justify-center rounded-2xl bg-[#3536FD] text-lg font-bold disabled:opacity-50"
              >
                {pending ? "Saving…" : "Check in"}
              </button>
            ) : (
              <p className="mb-3 text-center text-sm text-white/50">Already checked in</p>
            )}
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="flex min-h-12 w-full items-center justify-center text-base text-white/60"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {successGuest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/95 px-6">
          <CheckInSuccess guest={successGuest} />
        </div>
      )}
    </div>
  );
}

function LinkedInIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45zM22.23 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.46c.98 0 1.77-.77 1.77-1.73V1.73C24 .77 23.21 0 22.23 0z" />
    </svg>
  );
}
