import { redirect } from "next/navigation";
import { getCheckinAccess } from "@/lib/checkin/auth";
import { CHECKIN_EVENT } from "@/lib/checkin/event";
import { getGuestByCode, toPublicGuest } from "@/lib/checkin/guests";
import ConfirmPanel from "./ConfirmPanel";

export default async function GuestConfirmPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code: raw } = await params;
  const code = decodeURIComponent(raw).trim().toUpperCase();
  const access = await getCheckinAccess();

  if (!access.ok) {
    redirect(`/checkin/login?next=${encodeURIComponent(`/checkin/c/${code}`)}`);
  }

  let guest = null;
  let loadError: string | null = null;
  try {
    const row = await getGuestByCode(code);
    guest = row ? toPublicGuest(row) : null;
  } catch {
    loadError = "Could not load guest from the database.";
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 py-8">
      <p className="text-sm font-medium text-[#8b8cff]">{CHECKIN_EVENT.name}</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">Confirm attendance</h1>
      <p className="mt-1 text-sm text-white/50">
        Scanning does not check anyone in — tap Confirm below.
      </p>

      {loadError ? (
        <p className="mt-8 rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-4 text-red-200">
          {loadError}
        </p>
      ) : !guest ? (
        <div className="mt-8 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-6 text-center">
          <p className="text-xl font-semibold text-amber-100">Unknown code</p>
          <p className="mt-2 font-mono text-2xl tracking-wider text-white">{code}</p>
          <p className="mt-3 text-sm text-white/60">
            This QR is not on the guest list. Try the door list or add a walk-in.
          </p>
          <a
            href="/checkin"
            className="mt-6 inline-block rounded-xl bg-white/10 px-5 py-3 font-medium text-white"
          >
            Back to door
          </a>
        </div>
      ) : (
        <ConfirmPanel guest={guest} />
      )}
    </div>
  );
}
