"use client";

import { useState, useTransition } from "react";
import type { GuestPublic } from "@/lib/checkin/types";
import { downloadGuestQrZip } from "@/lib/checkin/qr-client";

export default function ToolsTab({
  guests,
  onImported,
}: {
  guests: GuestPublic[];
  onImported: () => void;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [confirmedOnly, setConfirmedOnly] = useState(true);

  function exportCsv() {
    window.location.href = "/api/checkin/export";
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg(null);
    startTransition(async () => {
      const text = await file.text();
      const res = await fetch("/api/checkin/import", {
        method: "POST",
        headers: { "Content-Type": "text/csv" },
        body: text,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg(data.error ?? "Import failed");
        return;
      }
      setMsg(`Imported / updated ${data.upserted} guests (check-ins preserved).`);
      onImported();
      e.target.value = "";
    });
  }

  function downloadZip() {
    setMsg(null);
    startTransition(async () => {
      try {
        await downloadGuestQrZip(window.location.origin, guests, confirmedOnly);
        setMsg(
          confirmedOnly
            ? "Downloaded confirmed-guest QR ZIP."
            : "Downloaded all-guest QR ZIP.",
        );
      } catch (err) {
        setMsg(err instanceof Error ? err.message : "ZIP failed");
      }
    });
  }

  function openPrintGrid() {
    const qs = confirmedOnly ? "?confirmed=1" : "";
    window.open(`/checkin/print${qs}`, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-5 pb-6">
      <section className="space-y-2 rounded-2xl border border-white/10 bg-white/5 p-4">
        <h2 className="text-lg font-bold">CSV export</h2>
        <p className="text-sm text-white/50">All guests with check-in status.</p>
        <button
          type="button"
          onClick={exportCsv}
          className="w-full rounded-xl bg-white/15 py-3 font-semibold"
        >
          Download CSV
        </button>
      </section>

      <section className="space-y-2 rounded-2xl border border-white/10 bg-white/5 p-4">
        <h2 className="text-lg font-bold">CSV import</h2>
        <p className="text-sm text-white/50">
          Columns: code, name, company, confirmed, optional photo_url /
          linkedin_url (aliases: photo, avatar, image, headshot, linkedin). Adds
          or updates; never clears check-ins. Blank photo_url on re-import keeps
          the existing photo.
        </p>
        <label className="block">
          <span className="sr-only">Choose CSV</span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={onFile}
            disabled={pending}
            className="block w-full text-sm text-white/70 file:mr-3 file:rounded-lg file:border-0 file:bg-[#3536FD] file:px-4 file:py-2 file:font-semibold file:text-white"
          />
        </label>
      </section>

      <section className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4">
        <h2 className="text-lg font-bold">QR download</h2>
        <p className="text-sm text-white/50">
          ZIP of ~800px PNGs named like FD-023_Firstname-Lastname.png. Each card
          shows QR, name, code, event, date.
        </p>
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={confirmedOnly}
            onChange={(e) => setConfirmedOnly(e.target.checked)}
            className="size-5 accent-[#3536FD]"
          />
          Confirmed guests only
        </label>
        <button
          type="button"
          onClick={downloadZip}
          disabled={pending || guests.length === 0}
          className="w-full rounded-xl bg-[#3536FD] py-3 font-bold disabled:opacity-50"
        >
          {pending ? "Working…" : "Download QR ZIP"}
        </button>
        <button
          type="button"
          onClick={openPrintGrid}
          className="w-full rounded-xl border border-white/20 py-3 font-semibold"
        >
          Open printable grid
        </button>
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-white/55">
        <h2 className="text-base font-bold text-white">Automation import</h2>
        <p className="mt-1">
          <code className="text-[#8b8cff]">POST /api/checkin/import</code> with{" "}
          <code className="text-white/80">Authorization: Bearer $CHECKIN_IMPORT_TOKEN</code>{" "}
          and JSON <code className="text-white/80">{"{ guests: [...] }"}</code>.
        </p>
      </section>

      {msg && (
        <p className="rounded-xl bg-white/10 px-3 py-2 text-sm text-white/85">{msg}</p>
      )}
    </div>
  );
}
