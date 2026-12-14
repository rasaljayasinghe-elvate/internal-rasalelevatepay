import { notFound } from "next/navigation";
import Link from "next/link";
import { isSampleUser } from "@/lib/campaigns";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/auth";
import { COHORT_LABEL } from "@/lib/activity-sheet";
import { DataError } from "@/components/DataError";
import FollowUpDone from "@/components/FollowUpDone";
import { databaseErrorMessage, db, schema } from "@/lib/db";
import IssueCard from "./IssueCard";
import PublishButton from "./PublishButton";

export const dynamic = "force-dynamic";


export default async function CallPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let call;
  try {
    call = await db.query.calls.findFirst({ where: eq(schema.calls.id, id) });
  } catch (err) {
    return (
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Call</h1>
        <div className="mt-4">
          <DataError message={databaseErrorMessage(err)} />
        </div>
      </div>
    );
  }
  if (!call) notFound();

  let callIssues;
  let callFollowUps;
  let user;
  let viewer;
  try {
    [callIssues, callFollowUps, user, viewer] = await Promise.all([
      db.query.issues.findMany({ where: eq(schema.issues.callId, id) }),
      db.query.followUps.findMany({ where: eq(schema.followUps.callId, id) }),
      db.query.users.findFirst({ where: eq(schema.users.userId, call.userId) }),
      getSessionUser(),
    ]);
  } catch (err) {
    return (
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {call.userId} — {call.callDate}
        </h1>
        <div className="mt-4">
          <DataError message={databaseErrorMessage(err)} />
        </div>
      </div>
    );
  }

  const pendingCount = callIssues.filter((i) => i.reviewStatus === "pending").length;
  const isOperator = viewer?.role === "operator";
  const readOnly = !isOperator || call.status === "published";

  return (
    <div className="wrap-anywhere">
      <nav aria-label="Related records" className="mb-3 flex flex-wrap gap-4 text-sm font-medium text-brand">
        <Link href="/calls">All calls</Link>
        <Link href={call.cohortAtCall ? `/activity?cohort=${call.cohortAtCall}` : "/activity"}>Customer activity</Link>
        {call.status === "published" && <>
          <Link href="/digest">Weekly digest</Link>
          <Link href="/engineering">Engineering issues</Link>
        </>}
      </nav>
      {isSampleUser(call.userId) && (
        <p className="mb-3 text-sm text-amber-800">Sample customer · excluded from reporting and exports.</p>
      )}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {call.userId} — {call.callDate}
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            {call.cohortAtCall ? COHORT_LABEL[call.cohortAtCall] : "No call list"}
            {" · "}
            Activity at time of call:{" "}
            <span className="font-medium">{call.userActivityAtCall ?? "unknown"}</span>
            {user && <> · currently {user.activity}</>}
          </p>
        </div>
        <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-700">
          {call.status}
        </span>
      </div>

      <section className="mt-6 rounded-xl border border-neutral-200 bg-white p-4">
        <h2 className="font-medium">Summary</h2>
        <p className="mt-1 text-sm text-neutral-700">{call.summary}</p>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-neutral-500">User goal</dt>
            <dd>{call.userGoal}</dd>
          </div>
          <div>
            <dt className="text-neutral-500">Onboarding stage</dt>
            <dd>{call.onboardingStage}</dd>
          </div>
          <div>
            <dt className="text-neutral-500">Sentiment</dt>
            <dd>{call.sentiment}</dd>
          </div>
        </dl>
        {call.redactionNotes && (
          <p className="mt-3 text-xs text-neutral-500">Masked: {call.redactionNotes}</p>
        )}
      </section>

      <section className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-medium">
            Issues ({callIssues.length}) — {pendingCount} pending review
          </h2>
          {!readOnly && (
            <PublishButton callId={call.id} disabled={pendingCount > 0} />
          )}
        </div>
        {!readOnly && (
          <p className="mt-1 text-sm text-neutral-600">
            {pendingCount > 0 && "Approve or reject every issue before publishing. "}
            Publishing locks reviews. Only approved issues appear in reports.
          </p>
        )}
        <div className="mt-3 space-y-3">
          {callIssues.map((issue) => (
            <IssueCard key={issue.id} issue={issue} readOnly={readOnly} />
          ))}
          {callIssues.length === 0 && (
            <p className="text-sm text-neutral-600">No issues were extracted from this call.</p>
          )}
        </div>
      </section>

      <section className="mt-6 rounded-xl border border-neutral-200 bg-white p-4">
        <h2 className="font-medium">Follow-ups</h2>
        <ul className="mt-2 divide-y divide-neutral-100 text-sm">
          {[...callFollowUps]
            .sort((a, b) => Number(a.done) - Number(b.done))
            .map((f) => (
              <li key={f.id} id={`follow-${f.id}`} className="flex scroll-mt-20 items-start justify-between gap-3 py-2 target:bg-amber-50">
                <div className={f.done ? "text-neutral-400 line-through" : ""}>
                  {f.action} {f.owner && <span className="text-neutral-500">({f.owner})</span>}
                  {f.dueDate && <span className="text-neutral-500"> — due {f.dueDate}</span>}
                </div>
                {isOperator && <FollowUpDone id={f.id} done={f.done} />}
              </li>
            ))}
          {callFollowUps.length === 0 && (
            <li className="py-2 text-neutral-600">No follow-ups extracted.</li>
          )}
        </ul>
      </section>
    </div>
  );
}
