"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import type { GuestPublic } from "@/lib/checkin/types";
import ScanTab from "./tabs/ScanTab";
import ListTab from "./tabs/ListTab";
import StatsTab from "./tabs/StatsTab";
import WalkInTab from "./tabs/WalkInTab";
import ToolsTab from "./tabs/ToolsTab";

type Tab = "scan" | "list" | "stats" | "walkin" | "tools";

type Stats = {
  total: number;
  confirmed: number;
  checkedIn: number;
  walkIns: number;
  checkedInConfirmed: number;
};

const TABS: { id: Tab; label: string }[] = [
  { id: "scan", label: "Scan" },
  { id: "list", label: "List" },
  { id: "stats", label: "Stats" },
  { id: "walkin", label: "Walk-in" },
  { id: "tools", label: "Tools" },
];

export default function CheckinApp() {
  const [tab, setTab] = useState<Tab>("scan");
  const [guests, setGuests] = useState<GuestPublic[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const refresh = useCallback(() => {
    startTransition(async () => {
      setError(null);
      try {
        const [gRes, sRes] = await Promise.all([
          fetch("/api/checkin/guests"),
          fetch("/api/checkin/stats"),
        ]);
        if (gRes.status === 401 || sRes.status === 401) {
          window.location.href = "/checkin/login?next=/checkin";
          return;
        }
        const gJson = await gRes.json();
        const sJson = await sRes.json();
        if (!gRes.ok) throw new Error(gJson.error ?? "Failed to load guests");
        if (!sRes.ok) throw new Error(sJson.error ?? "Failed to load stats");
        setGuests(gJson.guests ?? []);
        setStats(sJson.stats ?? null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Load failed");
      }
    });
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 15_000);
    return () => clearInterval(id);
  }, [refresh]);

  async function logout() {
    await fetch("/api/checkin/logout", { method: "POST" });
    window.location.href = "/checkin/login";
  }

  return (
    <div className="flex flex-1 flex-col pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
      {stats && (
        <div className="grid grid-cols-3 gap-2 px-4 py-3">
          <StatChip
            label="In / confirmed"
            value={`${stats.checkedInConfirmed}/${stats.confirmed}`}
          />
          <StatChip label="In / total" value={`${stats.checkedIn}/${stats.total}`} />
          <StatChip label="Walk-ins" value={String(stats.walkIns)} />
        </div>
      )}

      {error && (
        <p className="mx-4 mb-2 rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-100">
          {error}
        </p>
      )}

      <div className="flex-1 px-4">
        {tab === "scan" && <ScanTab onCheckedIn={refresh} />}
        {tab === "list" && (
          <ListTab guests={guests} onChanged={refresh} loading={pending} />
        )}
        {tab === "stats" && <StatsTab stats={stats} onRefresh={refresh} />}
        {tab === "walkin" && <WalkInTab onCreated={refresh} />}
        {tab === "tools" && <ToolsTab guests={guests} onImported={refresh} />}
      </div>

      <nav className="fixed bottom-0 left-0 right-0 z-20 border-t border-white/10 bg-[#0a0a1f]/98 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto flex max-w-xl items-stretch justify-between gap-0.5 px-1 pt-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-12 flex-1 rounded-lg px-1 py-2 text-xs font-semibold sm:text-sm ${
                tab === t.id
                  ? "bg-[#3536FD] text-white"
                  : "text-white/60 hover:bg-white/5"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex justify-center pb-1 pt-0.5">
          <button
            type="button"
            onClick={logout}
            className="text-[11px] text-white/35 underline-offset-2 hover:text-white/60 hover:underline"
          >
            Sign out door
          </button>
        </div>
      </nav>
    </div>
  );
}

function StatChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 px-2 py-2 text-center">
      <p className="text-lg font-bold tabular-nums tracking-tight text-white">{value}</p>
      <p className="text-[10px] font-medium uppercase tracking-wide text-white/45">{label}</p>
    </div>
  );
}
