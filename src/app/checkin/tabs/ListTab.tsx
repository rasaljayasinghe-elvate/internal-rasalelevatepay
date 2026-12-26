"use client";

import { useMemo, useState, useTransition } from "react";
import type { GuestPublic } from "@/lib/checkin/types";

function formatColombo(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("en-LK", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Colombo",
  });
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
        setFlash(data.message ?? "Already checked in");
      } else if (!res.ok) {
        setFlash(data.error ?? "Failed");
      } else {
        setFlash(`Checked in ${code}`);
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
        setFlash(data.error ?? "Undo failed");
      } else {
        setFlash(`Undid ${code}`);
      }
      onChanged();
    });
  }

  return (
    <div className="space-y-3 pb-4">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search name, company, code…"
        className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-base outline-none focus:border-[#3536FD]"
      />
      {flash && (
        <p className="rounded-lg bg-white/10 px-3 py-2 text-sm text-white/80">{flash}</p>
      )}
      <p className="text-xs text-white/40">
        {filtered.length} guests{loading ? " · refreshing…" : ""}
        {pending ? " · saving…" : ""}
      </p>
      <ul className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10">
        {filtered.map((g) => (
          <li key={g.code} className="flex items-start gap-3 bg-white/[0.03] px-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{g.name}</p>
              <p className="truncate text-sm text-white/55">{g.company || "—"}</p>
              <p className="mt-0.5 font-mono text-xs text-[#8b8cff]">
                {g.code}
                {g.confirmed ? " · Confirmed" : ""}
                {g.isWalkIn ? " · Walk-in" : ""}
                {g.checkedInAt ? ` · In ${formatColombo(g.checkedInAt)}` : ""}
              </p>
            </div>
            {g.checkedInAt ? (
              <button
                type="button"
                onClick={() => undo(g.code, g.name)}
                disabled={pending}
                className="shrink-0 rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white/70"
              >
                Undo
              </button>
            ) : (
              <button
                type="button"
                onClick={() => checkIn(g.code)}
                disabled={pending}
                className="shrink-0 rounded-lg bg-[#3536FD] px-3 py-2 text-xs font-bold text-white"
              >
                Check in
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
