import Link from "next/link";
import { and, eq, lt, notInArray } from "drizzle-orm";
import { Bars } from "@/components/Reporting";
import { digestPeriod, weeklyCalls } from "@/lib/customer-insights";
import { SAMPLE_USER_IDS } from "@/lib/campaigns";
import { buildEngineeringList } from "@/lib/engineering";
import { getSessionUser } from "@/auth";
import { DataError } from "@/components/DataError";
import { Badge } from "@/components/fields";
import { CALL_COHORTS, COHORT_LABEL, isCallCohort, type CallCohort } from "@/lib/activity-sheet";
import { loadIssueCounts, reviewQueue, type ReviewQueue } from "@/lib/dashboard";
import { databaseErrorMessage, db, schema } from "@/lib/db";

export const dynamic = "force-dynamic";

const QUEUE_LABEL: Record<ReviewQueue, string> = {
  review: "Needs review",
  publish: "Ready to publish",
  published: "Published",
};

const QUEUE_STYLE: Record<ReviewQueue, string> = {
  review: "bg-neutral-100 text-neutral-700",
  publish: "bg-brand-50 text-brand",
  published: "bg-green-100 text-green-800",
};

const FILTERS: { queue: ReviewQueue | null; label: string }[] = [
  { queue: null, label: "All" },
  { queue: "review", label: "Needs review" },
  { queue: "publish", label: "Ready to publish" },
  { queue: "published", label: "Published" },
];

function callsHref(queue: ReviewQueue | null, cohort: CallCohort | null, period?: string) {
  const params = new URLSearchParams();
  if (period) params.set("period", period);
  if (queue) params.set("queue", queue);
  if (cohort) params.set("cohort", cohort);
  const query = params.toString();
  return query ? `/calls?${query}#records` : "/calls#records";
}

async function loadInsights(today: string) {
  const [calls, issueCounts, groups, overdue] = await Promise.all([
    db.query.calls.findMany({
      columns: { id: true, userId: true, status: true, summary: true, callDate: true, cohortAtCall: true },
      where: notInArray(schema.calls.userId, SAMPLE_USER_IDS),
      orderBy: (c, { desc }) => desc(c.callDate),
    }),
    loadIssueCounts(),
    buildEngineeringList(),
    db.query.followUps.findMany({
      where: and(eq(schema.followUps.done, false), lt(schema.followUps.dueDate, today)),
      orderBy: (f, { asc }) => asc(f.dueDate),
    }),
  ]);
  const users = new Map(calls.map((c) => [c.id, c.userId]));
  return {
    calls, issueCounts,
    recurring: groups.filter((g) => g.callIds.length > 1)
      .sort((a, b) => b.callIds.length - a.callIds.length),
    overdue: overdue.filter((f) => users.has(f.callId)).map((f) => ({ ...f, user: users.get(f.callId) })),
  };
}

export default async function CallsPage({
  searchParams,
}: {
  searchParams: Promise<{ queue?: string; cohort?: string; period?: string }>;
}) {
  const { queue, cohort: cohortParam, period } = await searchParams;
  const digest = period === "digest";
  const { start, end: today } = digestPeriod();
  const filter = queue === "review" || queue === "publish" || queue === "published" ? queue : null;
  const cohort = isCallCohort(cohortParam) ? cohortParam : null;
  const user = await getSessionUser();
  let insights;
  try {
    insights = await loadInsights(today);
  } catch (err) {
    return <div><h1 className="mb-4 text-2xl font-bold">Calls</h1><DataError message={databaseErrorMessage(err)} /></div>;
  }
  const { calls, issueCounts, recurring, overdue } = insights;
  const isOperator = user?.role === "operator";
  const weeks = weeklyCalls(calls, today);
  const week = weeks.find((w) => w.label === period);
  const selectedPeriod = digest ? "digest" : week?.label;
  const rows = calls.filter(({ callDate }) => {
    if (digest) return callDate >= start && callDate <= today;
    if (week) return callDate >= week.label && callDate < week.endExclusive && callDate <= today;
    return true;
  }).map((call) => {
    const issues = issueCounts.get(call.id) ?? { pending: 0, total: 0 };
    return { call, queue: reviewQueue(call.status, issues.pending, issues.total) };
  });
  const inList = cohort ? rows.filter((row) => row.call.cohortAtCall === cohort) : rows;
  const shown = filter ? inList.filter((row) => row.queue === filter) : inList;
  const inQueue = filter ? rows.filter((row) => row.queue === filter) : rows;

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Calls</h1>
        {isOperator && (
          <Link
            href={cohort ? `/calls/new?cohort=${cohort}` : "/calls/new"}
            className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-brand-dark"
          >
            New call
          </Link>
        )}
      </div>

      <nav aria-label="Customer insights" className="mt-2 flex flex-wrap gap-4 text-sm font-medium text-brand">
        <Link href={cohort ? `/activity?cohort=${cohort}` : "/activity"}>Customer activity</Link>
        <Link href="/digest">Weekly digest</Link>
        <Link href="/engineering">Engineering issues</Link>
      </nav>
      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <section className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4">
          <h2 className="font-semibold">Overdue follow-ups ({overdue.length})</h2>
          {overdue.length === 0 && <p className="mt-2 text-sm text-neutral-600">No open follow-ups due before today (UTC).</p>}
          <ul className="mt-2 max-h-56 divide-y divide-neutral-100 overflow-y-auto text-sm">
            {overdue.map((f) => (
              <li key={f.id}>
                <Link className="block py-2 wrap-anywhere hover:text-brand" href={`/calls/${f.callId}#follow-${f.id}`}>
                  {f.action}
                  <span className="block text-xs text-neutral-600">{f.user} · Due {f.dueDate}{f.owner && ` · ${f.owner}`}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4">
          <h2 className="font-semibold">Calls by week</h2>
          <p className="mb-3 text-xs text-neutral-600">All lists · Mondays, through {today} UTC</p>
          {weeks.some((w) => w.value !== null)
            ? <Bars rows={weeks.map(({ label, value }) => ({
                label, value, href: value ? callsHref(null, null, label) : undefined,
              }))} />
            : <p className="text-sm text-neutral-600">No calls recorded through today.</p>}
        </section>
        <section className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4">
          <h2 className="font-semibold">Recurring published issues</h2>
          <p className="mb-3 text-xs text-neutral-600">Top themes by distinct calls · approved only, all time</p>
          {recurring.length ? (
            <Bars rows={recurring.slice(0, 5).map((g) => ({
              label: g.type.replaceAll("_", " "), detail: g.productArea.replaceAll("_", " "),
              value: g.callIds.length, href: `/engineering#${g.key}`,
            }))} />
          ) : <p className="text-sm text-neutral-600">No approved theme appears on multiple published calls.</p>}
        </section>
      </div>
      <h2 id="records" className="mt-6 font-semibold">Call records</h2>
      {selectedPeriod && (
        <p className="text-sm">{digest ? `${start} to ${today}` : `Week of ${selectedPeriod}`} UTC · <Link className="text-brand" href={callsHref(filter, cohort)}>Show all dates</Link></p>
      )}
      <div className="mt-2 flex flex-wrap gap-2 text-sm">
        {FILTERS.map((item) => (
          <Link
            key={item.label}
            href={callsHref(item.queue, cohort, selectedPeriod)}
            aria-current={filter === item.queue ? "page" : undefined}
            className={
              "rounded-md px-3 py-1 transition-colors " +
              (filter === item.queue
                ? "bg-brand-50 font-medium text-brand"
                : "text-neutral-600 hover:bg-neutral-100 hover:text-navy")
            }
          >
            {item.label} ({item.queue ? inList.filter((row) => row.queue === item.queue).length : inList.length})
          </Link>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap gap-2 text-sm">
        <Link
          href={callsHref(filter, null, selectedPeriod)}
          aria-current={!cohort ? "page" : undefined}
          className={
            "rounded-md px-3 py-1 transition-colors " +
            (!cohort
              ? "bg-brand-50 font-medium text-brand"
              : "text-neutral-600 hover:bg-neutral-100 hover:text-navy")
          }
        >
          All lists ({inQueue.length})
        </Link>
        {CALL_COHORTS.map((item) => (
          <Link
            key={item}
            href={callsHref(filter, item, selectedPeriod)}
            aria-current={cohort === item ? "page" : undefined}
            className={
              "rounded-md px-3 py-1 transition-colors " +
              (cohort === item
                ? "bg-brand-50 font-medium text-brand"
                : "text-neutral-600 hover:bg-neutral-100 hover:text-navy")
            }
          >
            {COHORT_LABEL[item]} ({inQueue.filter((row) => row.call.cohortAtCall === item).length})
          </Link>
        ))}
      </div>

      <div className="mt-4 divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white">
        {shown.length === 0 && (
          <p className="p-4 text-sm text-neutral-600">
            {rows.length === 0
              ? selectedPeriod ? "No calls in this period." : "No calls yet."
              : inList.length === 0
                ? "No calls on this list."
                : "Nothing in this queue."}
          </p>
        )}
        {shown.map(({ call, queue: callQueue }) => (
          <Link
            key={call.id}
            href={`/calls/${call.id}`}
            className="flex flex-col gap-2 p-4 wrap-anywhere hover:bg-brand-50/50 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <div className="font-medium">
                {call.userId} — {call.callDate}
                {call.cohortAtCall && (
                  <span className="font-normal text-neutral-500"> · {COHORT_LABEL[call.cohortAtCall]}</span>
                )}
              </div>
              <div className="mt-0.5 line-clamp-1 text-sm text-neutral-600">
                {call.summary ?? "No summary"}
              </div>
            </div>
            <Badge className={QUEUE_STYLE[callQueue]}>{QUEUE_LABEL[callQueue]}</Badge>
          </Link>
        ))}
      </div>
    </div>
  );
}
