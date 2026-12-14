import { redirect } from "next/navigation";
import Link from "next/link";
import { isCallCohort } from "@/lib/activity-sheet";
import { SAMPLE_USER_IDS } from "@/lib/campaigns";
import { getSessionUser } from "@/auth";
import { DataError } from "@/components/DataError";
import { databaseErrorMessage, db } from "@/lib/db";
import NewCallForm from "./NewCallForm";

export const dynamic = "force-dynamic";


export default async function NewCallPage({ searchParams }: { searchParams: Promise<{ cohort?: string }> }) {
  const viewer = await getSessionUser();
  if (viewer?.role !== "operator") redirect("/calls");
  const { cohort } = await searchParams;
  const initialCohort = isCallCohort(cohort) ? cohort : "depositors_active";

  let users: Awaited<ReturnType<typeof db.query.users.findMany>> = [];
  let loadError: string | null = null;
  try {
    users = await db.query.users.findMany({
      where: (u, { notInArray }) => notInArray(u.userId, SAMPLE_USER_IDS),
      orderBy: (u, { asc }) => asc(u.userId),
    });
  } catch (err) {
    loadError = databaseErrorMessage(err);
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">New call</h1>
      {loadError && (
        <div className="mt-4">
          <DataError message={loadError} />
        </div>
      )}
      <p className="mt-1 text-sm text-neutral-600">
        Choose a customer and date, then paste the transcript. We redact it before sending it to the model.
        {" "}<Link className="text-brand" href={`/activity?cohort=${initialCohort}`}>Import customer activity</Link>
      </p>
      {!loadError && <NewCallForm
        initialCohort={initialCohort}
        users={users.map((u) => ({
          userId: u.userId,
          email: u.email,
          activity: u.activity,
          cohort: u.cohort,
        }))}
      />}
    </div>
  );
}
