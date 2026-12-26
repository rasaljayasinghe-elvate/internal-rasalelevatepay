import { redirect } from "next/navigation";
import { getCheckinAccess } from "@/lib/checkin/auth";
import { CHECKIN_EVENT } from "@/lib/checkin/event";
import CheckinApp from "./CheckinApp";

export default async function CheckinPage() {
  const access = await getCheckinAccess();
  if (!access.ok) {
    redirect("/checkin/login?next=/checkin");
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col">
      <header className="sticky top-0 z-10 border-b border-white/10 bg-[#0a0a1f]/95 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
        <p className="text-xs font-medium uppercase tracking-wider text-[#8b8cff]">
          Elevate Pay · Door
        </p>
        <h1 className="text-xl font-bold tracking-tight">{CHECKIN_EVENT.name}</h1>
        <p className="text-sm text-white/55">
          {CHECKIN_EVENT.shortDate} · {CHECKIN_EVENT.venue}
        </p>
      </header>
      <CheckinApp />
    </div>
  );
}
