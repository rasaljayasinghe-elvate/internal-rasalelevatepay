"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { GuestPublic } from "@/lib/checkin/types";
import CheckInSuccess from "../components/CheckInSuccess";
import GuestAvatar from "../components/GuestAvatar";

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

type SheetStatus = "idle" | "unknown" | "ready" | "ok" | "already" | "err";

export default function ScanTab({
  onCheckedIn,
  onSheetOpenChange,
  active,
}: {
  onCheckedIn: () => void;
  onSheetOpenChange?: (open: boolean) => void;
  active: boolean;
}) {
  const regionId = "checkin-qr-reader";
  const scannerRef = useRef<{
    stop: () => Promise<void>;
    pause?: () => void;
    resume?: () => void;
  } | null>(null);
  const lastCode = useRef<string>("");
  const sheetOpenRef = useRef(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [showManual, setShowManual] = useState(false);
  const [manual, setManual] = useState("");
  const [guest, setGuest] = useState<GuestPublic | null>(null);
  const [unknownCode, setUnknownCode] = useState<string | null>(null);
  const [status, setStatus] = useState<SheetStatus>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const sheetOpen =
    status === "ready" ||
    status === "already" ||
    status === "ok" ||
    status === "unknown" ||
    status === "err";

  useEffect(() => {
    sheetOpenRef.current = sheetOpen;
    onSheetOpenChange?.(sheetOpen);
  }, [sheetOpen, onSheetOpenChange]);

  useEffect(() => {
    let cancelled = false;

    async function start() {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        const scanner = new Html5Qrcode(regionId);
        scannerRef.current = scanner;
        const box = Math.min(280, Math.floor(window.innerWidth * 0.72));
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: box, height: box }, aspectRatio: 1 },
          (decoded) => {
            if (sheetOpenRef.current) return;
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
          "Camera unavailable. Allow camera access, or type a code instead.",
        );
        setShowManual(true);
      }
    }

    void start();

    return () => {
      cancelled = true;
      if (resetTimer.current) clearTimeout(resetTimer.current);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount once; keep camera across tab visibility
  }, []);

  useEffect(() => {
    // When leaving Scan tab, clear any open sheet so nav isn't stuck dimmed.
    if (!active) {
      clearSheet(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  async function lookup(code: string) {
    if (resetTimer.current) {
      clearTimeout(resetTimer.current);
      resetTimer.current = null;
    }
    setMessage(null);
    setGuest(null);
    setUnknownCode(null);
    setStatus("idle");
    haptic("light");

    const res = await fetch(`/api/checkin/guests/${encodeURIComponent(code)}`);
    const data = await res.json().catch(() => ({}));
    if (res.status === 404) {
      setStatus("unknown");
      setUnknownCode(code);
      setMessage(`Unknown code`);
      haptic("error");
      return;
    }
    if (!res.ok) {
      setStatus("err");
      setMessage(data.error ?? "Lookup failed");
      haptic("error");
      return;
    }
    setGuest(data.guest);
    if (data.guest?.checkedInAt) {
      setStatus("already");
      setMessage(`Already checked in at ${formatColombo(data.guest.checkedInAt)}`);
      haptic("warn");
    } else {
      setStatus("ready");
    }
  }

  function clearSheet(allowRescan: boolean) {
    if (resetTimer.current) {
      clearTimeout(resetTimer.current);
      resetTimer.current = null;
    }
    setGuest(null);
    setUnknownCode(null);
    setMessage(null);
    setStatus("idle");
    if (allowRescan) {
      // Brief cooldown so the same QR isn't immediately re-read.
      setTimeout(() => {
        lastCode.current = "";
      }, 800);
    }
  }

  function confirm() {
    if (!guest || status === "ok" || status === "already") return;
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
        haptic("warn");
        return;
      }
      if (!res.ok) {
        setStatus("err");
        setMessage(data.error ?? "Check-in failed");
        haptic("error");
        return;
      }
      setStatus("ok");
      setMessage("Checked in");
      if (data.guest) setGuest(data.guest);
      onCheckedIn();
      haptic("success");
      resetTimer.current = setTimeout(() => {
        clearSheet(true);
      }, 1500);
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
    <div className="relative flex h-full min-h-0 flex-col bg-black">
      <div
        id={regionId}
        className="checkin-scanner absolute inset-0 overflow-hidden bg-black"
      />

      {/* Scan framing + helpers sit above the live feed */}
      <div className="pointer-events-none absolute inset-0 z-[1] flex flex-col justify-between p-4 pb-3">
        <div className="pointer-events-auto self-center rounded-full bg-black/45 px-3 py-1.5 text-xs font-medium text-white/80 backdrop-blur">
          Align QR in the frame
        </div>
        <div className="pointer-events-auto space-y-2 pb-1">
          {cameraError && (
            <p className="rounded-xl bg-amber-500/90 px-3 py-2 text-sm font-medium text-white">
              {cameraError}
            </p>
          )}
          {!showManual ? (
            <button
              type="button"
              onClick={() => setShowManual(true)}
              className="mx-auto flex min-h-12 w-full max-w-sm items-center justify-center rounded-xl border border-white/25 bg-black/60 text-sm font-semibold text-white backdrop-blur"
            >
              Type code instead
            </button>
          ) : (
            <form
              onSubmit={onManual}
              className="mx-auto flex w-full max-w-sm gap-2 rounded-2xl bg-black/70 p-2 backdrop-blur"
            >
              <input
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                placeholder="FD-023"
                autoCapitalize="characters"
                className="min-h-12 min-w-0 flex-1 rounded-xl border border-white/20 bg-white/10 px-3 text-base text-white outline-none"
              />
              <button
                type="submit"
                className="min-h-12 shrink-0 rounded-xl bg-[#3536FD] px-4 text-sm font-bold text-white"
              >
                Look up
              </button>
            </form>
          )}
        </div>
      </div>

      {sheetOpen && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end">
          <button
            type="button"
            aria-label="Dismiss"
            className="absolute inset-0 bg-black/60"
            onClick={() => clearSheet(true)}
          />
          <div
            role="dialog"
            aria-modal="true"
            className={`relative mx-auto w-full max-w-xl rounded-t-3xl px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 shadow-2xl ${
              status === "ok"
                ? "bg-emerald-950"
                : status === "already"
                  ? "bg-[#2a2010]"
                  : status === "unknown" || status === "err"
                    ? "bg-[#2a1212]"
                    : "bg-[#12122a]"
            }`}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/25" />

            {status === "ok" && guest && (
              <div className="mb-4">
                <CheckInSuccess guest={guest} />
                <p className="mt-4 text-center text-sm text-emerald-200/80">
                  Returning to scanner…
                </p>
              </div>
            )}

            {status === "already" && (
              <div className="mb-4 rounded-2xl bg-amber-500/25 px-4 py-3 text-amber-50">
                <p className="text-lg font-bold">Already checked in</p>
                <p className="text-base opacity-90">
                  at {formatColombo(guest?.checkedInAt ?? null)}
                </p>
              </div>
            )}

            {(status === "unknown" || status === "err") && (
              <div className="mb-4 rounded-2xl bg-red-500/25 px-4 py-3 text-red-50">
                <p className="text-lg font-bold">
                  {status === "unknown" ? "Unknown code" : "Something went wrong"}
                </p>
                <p className="mt-1 font-mono text-xl tracking-wider">
                  {unknownCode ?? message}
                </p>
              </div>
            )}

            {guest && status !== "ok" && (
              <div className="mb-5 flex gap-4">
                <GuestAvatar
                  name={guest.name}
                  photoUrl={guest.photoUrl}
                  size="lg"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-sm tracking-wider text-[#8b8cff]">
                    {guest.code}
                    {guest.confirmed ? " · Confirmed" : ""}
                  </p>
                  <h2 className="mt-1 text-[1.75rem] font-bold leading-tight tracking-tight text-white sm:text-[2rem]">
                    {guest.name}
                  </h2>
                  {guest.company && (
                    <p className="mt-2 text-lg leading-snug text-white/70">{guest.company}</p>
                  )}
                </div>
              </div>
            )}

            {status === "ready" && (
              <button
                type="button"
                onClick={confirm}
                disabled={pending}
                className="mb-3 flex min-h-16 w-full items-center justify-center rounded-2xl bg-[#3536FD] text-xl font-bold text-white active:bg-[#2324d6] disabled:opacity-50"
              >
                {pending ? "Saving…" : "Confirm attendance"}
              </button>
            )}

            {(status === "already" || status === "unknown" || status === "err") && (
              <button
                type="button"
                onClick={() => clearSheet(true)}
                className="mb-3 flex min-h-14 w-full items-center justify-center rounded-2xl bg-white/15 text-lg font-bold text-white"
              >
                Scan next
              </button>
            )}

            <button
              type="button"
              onClick={() => clearSheet(true)}
              className="flex min-h-12 w-full items-center justify-center text-base font-medium text-white/60"
            >
              {status === "ready" ? "Cancel" : "Rescan"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
