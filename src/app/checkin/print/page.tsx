import { redirect } from "next/navigation";
import { getCheckinAccess } from "@/lib/checkin/auth";
import { CHECKIN_EVENT } from "@/lib/checkin/event";
import { listGuests, toPublicGuest } from "@/lib/checkin/guests";
import PrintGrid from "./PrintGrid";

export default async function CheckinPrintPage({
  searchParams,
}: {
  searchParams: Promise<{ confirmed?: string }>;
}) {
  const access = await getCheckinAccess();
  if (!access.ok) {
    redirect("/checkin/login?next=/checkin/print");
  }

  const params = await searchParams;
  const confirmedOnly = params.confirmed === "1" || params.confirmed === "true";
  const all = (await listGuests()).map(toPublicGuest);
  const guests = confirmedOnly ? all.filter((g) => g.confirmed) : all;

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-white text-navy">
      <div className="border-b border-neutral-200 px-6 py-4 print:hidden">
        <h1 className="text-xl font-bold">{CHECKIN_EVENT.name} — QR grid</h1>
        <p className="text-sm text-navy-700">
          {guests.length} badges{confirmedOnly ? " (confirmed only)" : ""}. Use
          browser Print.
        </p>
      </div>
      <PrintGrid
        guests={guests}
        eventName={CHECKIN_EVENT.name}
        eventDate={CHECKIN_EVENT.shortDate}
      />
    </div>
  );
}
