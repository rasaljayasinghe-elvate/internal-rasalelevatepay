import { redirect } from "next/navigation";
import { getCheckinAccess } from "@/lib/checkin/auth";
import CheckinApp from "./CheckinApp";

export default async function CheckinPage() {
  const access = await getCheckinAccess();
  if (!access.ok) {
    redirect("/checkin/login?next=/checkin");
  }

  return (
    <div className="mx-auto flex h-dvh max-w-xl flex-col overflow-hidden">
      <CheckinApp />
    </div>
  );
}
