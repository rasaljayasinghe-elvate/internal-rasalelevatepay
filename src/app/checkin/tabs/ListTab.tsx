"use client";

import { useMemo, useState, useTransition } from "react";
import type { GuestPublic } from "@/lib/checkin/types";
import GuestAvatar from "../components/GuestAvatar";
import PhotoPickerButton from "../components/PhotoPickerButton";

function formatColombo(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("en-LK", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Colombo",
  });
}

function haptic(kind: "success" | "warn" | "light" = "light") {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(kind === "success" ? [12, 40, 18] : kind === "warn" ? [30] : [10]);
    }
  } catch {
    // ignore
  }
}

export default function ListTab({
  guests,
  onChanged,
  loading,
}: {
  guests: GuestPublic[];
  onChanged: () => void;
  loading: boolean;
}) {
  const [q, setQ] = useState("");
  const [pending, startTransition] = useTransition();
  const [flash, setFlash] = useState<string | null>(null);
  const [flashKind, setFlashKind] = useState<"ok" | "warn" | "err">("ok");

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = [...guests].sort((a, b) => a.name.localeCompare(b.name));
    if (!needle) return list;
    return list.filter(
      (g) =>
        g.name.toLowerCase().includes(needle) ||
        (g.company ?? "").toLowerCase().includes(needle) ||
        g.code.toLowerCase().includes(needle),
    );
  }, [guests, q]);

  function checkIn(code: string) {
    startTransition(async () => {
      const res = await fetch(`/api/checkin/guests/${encodeURIComponent(code)}`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        setFlashKind("warn");
        setFlash(data.message ?? "Already checked in");
        haptic("warn");
      } else if (!res.ok) {
        setFlashKind("err");
        setFlash(data.error ?? "Failed");
      } else {
        setFlashKind("ok");
        setFlash(`Checked in ${data.guest?.name ?? code}`);
        haptic("success");
      }
      onChanged();
    });
  }

  function undo(code: string, name: string) {
    if (!window.confirm(`Undo check-in for ${name} (${code})?`)) return;
    startTransition(async () => {
      const res = await fetch(`/api/checkin/guests/${encodeURIComponent(code)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setFlashKind("err");
        setFlash(data.error ?? "Undo failed");
      } else {
        setFlashKind("warn");
        setFlash(`Undid ${name}`);
      }
      onChanged();
    });
  }

  return (
    <div className="space-y-3 pb-4 pt-1">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search name, company, code…"
        className="min-h-12 w-full rounded-xl border border-white/20 bg-white/10 px-4 text-base outline-none focus:border-[#3536FD]"
      />
      {flash && (
        <p
          className={`rounded-xl px-3 py-3 text-sm font-medium ${
            flashKind === "ok"
              ? "bg-emerald-500/20 text-emerald-100"
              : flashKind === "warn"
                ? "bg-amber-500/20 text-amber-50"
                : "bg-red-500/20 text-red-100"
          }`}
        >
          {flash}
        </p>
      )}
      <p className="text-xs text-white/40">
        {filtered.length} guests{loading ? " · refreshing…" : ""}
        {pending ? " · saving…" : ""}
      </p>
      <ul className="space-y-2">
        {filtered.map((g) => {
          const inAt = g.checkedInAt;
          return (
            <li
              key={g.code}
              className={`rounded-2xl border px-3 py-3 ${
                inAt
                  ? "border-emerald-500/25 bg-emerald-500/10"
                  : "border-white/10 bg-white/[0.04]"
              }`}
            >
              <div className="flex items-center gap-3">
                <GuestAvatar name={g.name} photoUrl={g.photoUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-semibold leading-tight">{g.name}</p>
                  <p className="mt-0.5 truncate text-sm text-white/55">
                    {g.company || "—"}
                  </p>
                  <p className="mt-1 font-mono text-xs text-[#8b8cff]">
                    {g.code}
                    {g.confirmed ? " · Confirmed" : ""}
                    {g.isWalkIn ? " · Walk-in" : ""}
                    {inAt ? ` · In ${formatColombo(inAt)}` : ""}
                  </p>
                  <div className="mt-2">
                    <PhotoPickerButton
                      code={g.code}
                      hasPhoto={Boolean(g.photoUrl)}
                      onSaved={onChanged}
                      compact
                    />
                  </div>
                </div>
                {inAt ? (
                  <button
                    type="button"
                    onClick={() => undo(g.code, g.name)}
                    disabled={pending}
                    className="min-h-12 shrink-0 rounded-xl border border-white/25 px-4 text-sm font-semibold text-white/80"
                  >
                    Undo
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => checkIn(g.code)}
                    disabled={pending}
                    className="min-h-12 shrink-0 rounded-xl bg-[#3536FD] px-4 text-sm font-bold text-white active:bg-[#2324d6]"
                  >
                    Check in
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
