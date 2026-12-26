import { redirect } from "next/navigation";
import { LogoMark } from "@/components/Logo";
import { getCheckinAccess } from "@/lib/checkin/auth";
import { CHECKIN_EVENT } from "@/lib/checkin/event";
import CheckinLoginForm from "./CheckinLoginForm";

export default async function CheckinLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const access = await getCheckinAccess();
  const params = await searchParams;
  const nextPath =
    params.next && params.next.startsWith("/checkin") ? params.next : "/checkin";

  if (access.ok) redirect(nextPath);

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <LogoMark className="size-14" />
      <p className="mt-5 text-sm font-medium text-[#8b8cff]">Elevate Pay · Door</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">{CHECKIN_EVENT.name}</h1>
      <p className="mt-2 text-base text-white/70">
        {CHECKIN_EVENT.dateLabel} · {CHECKIN_EVENT.timeLabel}
      </p>
      <p className="mt-1 text-sm text-white/50">{CHECKIN_EVENT.venue}</p>
      <CheckinLoginForm nextPath={nextPath} />
    </div>
  );
}
