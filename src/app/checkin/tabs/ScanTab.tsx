"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { GuestPublic } from "@/lib/checkin/types";

function extractCode(raw: string): string | null {
  const text = raw.trim();
  const urlMatch = text.match(/\/checkin\/c\/([A-Za-z0-9_-]+)/i);
  if (urlMatch) return urlMatch[1]!.toUpperCase();
  const codeMatch = text.match(/\b(FD|WI)-\d{3,}\b/i);
  if (codeMatch) return codeMatch[0]!.toUpperCase();
  if (/^[A-Z]{2}-\d{3,}$/i.test(text)) return text.toUpperCase();
  return null;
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

export default function ScanTab({ onCheckedIn }: { onCheckedIn: () => void }) {
  const regionId = "checkin-qr-reader";
  const scannerRef = useRef<{ stop: () => Promise<void> } | null>(null);
  const lastCode = useRef<string>("");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [guest, setGuest] = useState<GuestPublic | null>(null);
  const [status, setStatus] = useState<"idle" | "unknown" | "ready" | "ok" | "already" | "err">(
    "idle",
  );
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;

    async function start() {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        const scanner = new Html5Qrcode(regionId);
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: "environment" },
          { fps: 8, qrbox: { width: 260, height: 260 } },
          (decoded) => {
            const code = extractCode(decoded);
            if (!code || code === lastCode.current) return;
            lastCode.current = code;
            void lookup(code);
          },
          () => {},
        );
      } catch (err) {
        console.error(err);
        setCameraError(
          "Camera unavailable. Allow camera access, or enter a code manually below.",
        );
      }
    }

    void start();

    return () => {
      cancelled = true;
      const s = scannerRef.current;
      scannerRef.current = null;
      if (!s) return;
      try {
        const stopping = s.stop();
        if (stopping && typeof stopping.then === "function") {
          void stopping.catch(() => {});
        }
      } catch {
        // html5-qrcode throws sync if start() never succeeded.
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount once
  }, []);

  async function lookup(code: string) {
    setMessage(null);
    setGuest(null);
    setStatus("idle");
    const res = await fetch(`/api/checkin/guests/${encodeURIComponent(code)}`);
    const data = await res.json().catch(() => ({}));
    if (res.status === 404) {
      setStatus("unknown");
      setMessage(`Unknown code: ${code}`);
      return;
    }
    if (!res.ok) {
      setStatus("err");
      setMessage(data.error ?? "Lookup failed");
      return;
    }
    setGuest(data.guest);
    if (data.guest?.checkedInAt) {
      setStatus("already");
      setMessage(`Already checked in at ${formatColombo(data.guest.checkedInAt)}`);
    } else {
      setStatus("ready");
    }
  }

  function confirm() {
    if (!guest) return;
    startTransition(async () => {
      const res = await fetch(`/api/checkin/guests/${encodeURIComponent(guest.code)}`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        setStatus("already");
        setMessage(data.message ?? "Already checked in");
        if (data.guest) setGuest(data.guest);
        onCheckedIn();
        return;
      }
      if (!res.ok) {
        setStatus("err");
        setMessage(data.error ?? "Check-in failed");
        return;
      }
      setStatus("ok");
      setMessage("Checked in.");
      if (data.guest) setGuest(data.guest);
      onCheckedIn();
      setTimeout(() => {
        lastCode.current = "";
      }, 2500);
    });
  }

  function onManual(e: React.FormEvent) {
    e.preventDefault();
    const code = extractCode(manual) ?? manual.trim().toUpperCase();
    if (!code) return;
    lastCode.current = code;
    void lookup(code);
  }

  return (
    <div className="space-y-4 pb-4">
      <div
        id={regionId}
        className="overflow-hidden rounded-2xl border border-white/15 bg-black [&_video]:!rounded-2xl"
      />
      {cameraError && (
        <p className="rounded-xl bg-amber-500/15 px-3 py-2 text-sm text-amber-100">
          {cameraError}
        </p>
      )}

      <form onSubmit={onManual} className="flex gap-2">
        <input
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          placeholder="FD-023 or paste QR URL"
          className="min-w-0 flex-1 rounded-xl border border-white/20 bg-white/10 px-3 py-3 text-base outline-none focus:border-[#3536FD]"
        />
        <button
          type="submit"
          className="rounded-xl bg-white/15 px-4 py-3 font-semibold text-white"
        >
          Look up
        </button>
      </form>

      {message && !guest && (
        <p
          className={`rounded-xl px-4 py-3 text-base font-medium ${
            status === "unknown"
              ? "bg-amber-500/20 text-amber-50"
              : "bg-red-500/20 text-red-100"
          }`}
        >
          {message}
        </p>
      )}

      {guest && (
        <div className="rounded-2xl border border-white/15 bg-white/5 p-4">
          <p className="font-mono text-sm text-[#8b8cff]">{guest.code}</p>
          <h2 className="mt-1 text-2xl font-bold">{guest.name}</h2>
          {guest.company && <p className="mt-1 text-white/65">{guest.company}</p>}
          <p className="mt-2 text-sm text-white/50">
            {guest.confirmed ? "Confirmed RSVP" : "Not confirmed"}
            {guest.checkedInAt
              ? ` · In at ${formatColombo(guest.checkedInAt)}`
              : ""}
          </p>

          {status === "already" && message && (
            <p className="mt-3 rounded-lg bg-amber-500/25 px-3 py-2 text-amber-50">
              {message}
            </p>
          )}
          {status === "ok" && message && (
            <p className="mt-3 rounded-lg bg-emerald-500/25 px-3 py-2 text-emerald-50">
              {message}
            </p>
          )}

          <button
            type="button"
            onClick={confirm}
            disabled={pending || status === "ok"}
            className="mt-4 w-full rounded-2xl bg-[#3536FD] py-4 text-lg font-bold hover:bg-[#2324d6] disabled:opacity-50"
          >
            {pending
              ? "Saving…"
              : guest.checkedInAt
                ? `Already in at ${formatColombo(guest.checkedInAt)}`
                : "Confirm attendance"}
          </button>
        </div>
      )}
    </div>
  );
}
