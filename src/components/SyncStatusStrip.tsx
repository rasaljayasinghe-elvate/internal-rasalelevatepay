"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { SyncSourceStatus } from "@/lib/sync-status";

function relativeTime(date: Date | string | null): string {
  if (!date) return "Never";
  const ms = Date.now() - new Date(date).getTime();
  const mins = Math.round(ms / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

function statusDot(status: SyncSourceStatus["status"], ready: boolean) {
  if (!ready) return "bg-neutral-300";
  if (status === "success") return "bg-emerald-500";
  if (status === "partial") return "bg-amber-400";
  if (status === "failed") return "bg-red-500";
  return "bg-neutral-300";
}

export function SyncStatusStrip({
  sources,
  canSync,
}: {
  sources: SyncSourceStatus[];
  canSync: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function runSync() {
    setMessage(null);
    startTransition(async () => {
      try {
        const res = await fetch("/api/ops/sync", { method: "POST" });
        if (!res.ok) {
          setMessage(res.status === 403 ? "Operators only" : "Sync failed");
          return;
        }
        setMessage("Sync finished");
        router.refresh();
      } catch {
        setMessage("Sync failed");
      }
    });
  }

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white px-4 py-3 shadow-xs">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="font-medium text-neutral-950">Live sync</span>
        {sources.map((s) => (
          <span key={s.name} className="inline-flex items-center gap-1.5 text-neutral-600">
            <span
              className={`inline-block size-2 rounded-full ${statusDot(s.status, s.ready)}`}
              title={
                !s.ready
                  ? "Credentials missing"
                  : `${s.status}${s.scope ? ` · ${s.scope}` : ""} · ${s.records} records`
              }
            />
            <span className="font-medium text-neutral-800">{s.name}</span>
            <span className="tabular-nums text-neutral-500">
              {s.ready ? relativeTime(s.finishedAt) : "Setup"}
            </span>
          </span>
        ))}
        <span className="ml-auto flex flex-wrap items-center gap-3">
          {message && <span className="text-xs text-neutral-500">{message}</span>}
          {canSync && (
            <button
              type="button"
              disabled={pending}
              onClick={runSync}
              className="rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-dark disabled:opacity-60"
            >
              {pending ? "Syncing…" : "Run sync"}
            </button>
          )}
          <Link href="/data-health" className="text-xs font-medium text-brand">
            Data health →
          </Link>
        </span>
      </div>
    </section>
  );
}
