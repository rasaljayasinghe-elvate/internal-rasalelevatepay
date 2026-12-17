import Link from "next/link";
import { and, asc, count, desc, eq, gte, inArray, max, min, ne, notInArray } from "drizzle-orm";
import { getSessionUser } from "@/auth";
import { DataError } from "@/components/DataError";
import { SAMPLE_USER_IDS, formatUsd, reportingBooking } from "@/lib/campaigns";
import { databaseErrorMessage, db, schema } from "@/lib/db";
import { apifyConfig, apifySetupBannerVars } from "@/lib/apify";
import { dubConfig, dubSetupBannerVars } from "@/lib/dub";
import { metaConfig, metaSetupBannerVars } from "@/lib/meta";
import { metaAdsConfig, metaAdsSetupBannerVars, loadMetaAdsTotals } from "@/lib/meta-ads";
import { metricoolConfig } from "@/lib/metricool";
import { colomboToday, shiftDay, trend } from "@/lib/trends";

export const dynamic = "force-dynamic";

async function health(series: string, days: number) {
  const { syncRuns: runs, observations: o, users, campaignCreators: b } = schema;
  const [latest, successes, bookings, examples, [activity], seriesList, regions, creators] =
    await Promise.all([
      db
        .selectDistinctOn([runs.source, runs.scope])
        .from(runs)
        .orderBy(runs.source, runs.scope, desc(runs.finishedAt)),
      db
        .select({ source: runs.source, scope: runs.scope, last: max(runs.finishedAt) })
        .from(runs)
        .where(eq(runs.status, "success"))
        .groupBy(runs.source, runs.scope),
      db.query.campaignCreators.findMany({
        where: ne(b.status, "dropped"),
        with: { creator: { columns: { name: true } }, campaign: { columns: { name: true } } },
      }),
      db.$count(users, inArray(users.userId, SAMPLE_USER_IDS)),
      db
        .select({ total: count(), signed: count(users.signupDate), last: max(users.updatedAt) })
        .from(users)
        .where(notInArray(users.userId, SAMPLE_USER_IDS)),
      db
        .select({
          source: o.source,
          scope: o.scope,
          metric: o.metric,
          kind: o.kind,
          since: min(o.day),
          latest: max(o.day),
        })
        .from(o)
        .groupBy(o.source, o.scope, o.metric, o.kind)
        .orderBy(desc(max(o.day)), o.source, o.scope, o.metric, o.kind),
      db.query.regions.findMany({ where: ne(schema.regions.status, "planned") }),
      db.query.creators.findMany({
        columns: { name: true, dubLinkId: true },
        with: { bookings: { columns: { id: true } } },
      }),
    ]);
  const options = seriesList.map((s) => {
    const owners = s.source === "Dub" ? creators.filter((c) => c.dubLinkId?.trim() === s.scope) : [];
    const label = owners.length === 1 ? owners[0].name : s.scope;
    const shared = owners.length > 1 || owners[0]?.bookings.length > 1;
    return { ...s, label, shared, key: JSON.stringify([s.source, s.scope, s.metric, s.kind]) };
  });
  const selected = options.find((s) => s.key === series) ?? options[0];
  const today = selected?.kind === "daily" ? colomboToday() : new Date().toISOString().slice(0, 10);
  const points = selected
    ? await db
        .select({ day: o.day, value: o.value })
        .from(o)
        .where(
          and(
            eq(o.source, selected.source),
            eq(o.scope, selected.scope),
            eq(o.metric, selected.metric),
            eq(o.kind, selected.kind),
            gte(o.day, shiftDay(today, -2 * days)),
          ),
        )
        .orderBy(asc(o.day))
    : [];
  const live = bookings.filter((row) => !row.isSample);
  return {
    latest,
    successes,
    examples,
    activity,
    options,
    selected,
    today,
    points,
    live,
    samples: bookings.length - live.length,
    review: live.filter(
      (row) => (row.reviewClicks && row.clicks != null) || (row.reviewSignups && row.signups != null),
    ),
    missing: live
      .map(reportingBooking)
      .filter((row) =>
        [row.agreedUsd, row.clicks, row.signups, row.kycCompletions, row.firstDeposits].includes(null),
      ),
    baseline: live.filter((row) => row.campaignId === "cmp_sl_nov_2026").length,
    noMeta: regions.filter((r) => !r.metaIgAccountId && !r.metaFbPageId).map((r) => r.code),
    metaAds: await loadMetaAdsTotals({
      since: shiftDay(colomboToday(), -days + 1),
      until: colomboToday(),
    }),
  };
}

type Health = Awaited<ReturnType<typeof health>>;
const panel = "rounded-2xl border border-neutral-200 bg-white p-5";
const timestamp = (d?: Date | null) =>
  d ? `${d.toISOString().slice(0, 16).replace("T", " ")} UTC` : "Not recorded";

export default async function DataHealth({
  searchParams,
}: {
  searchParams: Promise<{ days?: string; series?: string }>;
}) {
  const params = await searchParams;
  const days = params.days === "90" ? 90 : params.days === "30" ? 30 : 7;
  const viewer = await getSessionUser();
  let data: Health;
  try {
    data = await health(params.series ?? "", days);
  } catch (err) {
    return <DataError message={databaseErrorMessage(err)} />;
  }
  const sources = [
    {
      name: "Dub",
      ready: dubConfig().configured,
      vars: dubSetupBannerVars(),
      description: "Creator links · clicks and leads",
      match: (source: string) => source === "Dub",
    },
    {
      name: "Meta",
      ready: metaConfig().configured,
      vars: metaSetupBannerVars(),
      description: "Brand posts · latest 25 per account",
      match: (source: string) => source === "Meta",
    },
    {
      name: "Meta Ads",
      ready: metaAdsConfig().configured,
      vars: metaAdsSetupBannerVars(),
      description: `Paid campaigns · act_${metaAdsConfig().adAccountId}`,
      match: (source: string) => source === "Meta Ads",
    },
    {
      name: "Apify",
      ready: apifyConfig().configured,
      vars: apifySetupBannerVars(),
      description: "Creator discovery · human review required",
      match: (source: string) => source === "Apify",
    },
    {
      name: "Metricool",
      ready: metricoolConfig().configured,
      vars: ["METRICOOL_TOKEN", "METRICOOL_USER_ID", "Campaign or default METRICOOL_BLOG_ID"],
      description: "Brand timelines · campaign refresh",
      match: (source: string) => source === "Metricool",
    },
  ];
  return (
    <div className="space-y-5 text-sm text-neutral-700">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-950">Data health</h1>
        <p className="mt-1">
          All regions · Scheduled every 6 hours via Netlify · Configuration alone does not confirm a
          successful sync.
        </p>
      </header>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {sources.map((s) => (
          <section className={panel} key={s.name}>
            <h2 className="text-base font-semibold text-neutral-950">{s.name}</h2>
            <p>{s.description}</p>
            <p className="mt-3 font-medium">{s.ready ? "Credentials set" : "Setup needed"}</p>
            {s.name === "Meta" && data.noMeta.length > 0 && <p>No account: {data.noMeta.join(", ")}</p>}
            {s.name === "Meta Ads" && data.metaAds.configured && (
              <p>
                Last {days}d · {formatUsd(data.metaAds.spend)} spend ·{" "}
                {data.metaAds.results || data.metaAds.leads} results
              </p>
            )}
            {!data.latest.some((r) => s.match(r.source)) && <p>No sync recorded yet</p>}
            {data.latest
              .filter((r) => s.match(r.source))
              .map((r) => (
                <div key={r.id} className="mt-3 border-t border-neutral-100 pt-2">
                  <p className="break-words font-medium">
                    {r.scope} · {r.status} · {r.records} records
                  </p>
                  <p>Attempt: {timestamp(r.finishedAt)}</p>
                  <p>
                    Last success:{" "}
                    {timestamp(
                      data.successes.find((x) => x.source === r.source && x.scope === r.scope)?.last,
                    )}
                  </p>
                </div>
              ))}
            {viewer?.role === "operator" && (
              <details className="mt-3">
                <summary className="cursor-pointer font-medium text-brand">Setup</summary>
                <p>Set credentials on the server and verify account mappings:</p>
                {s.vars.map((v) => (
                  <div className="break-all" key={v}>
                    {v}
                  </div>
                ))}
              </details>
            )}
          </section>
        ))}
      </div>
      <section className={`${panel} space-y-2`}>
        <h2 className="text-lg font-semibold text-neutral-950">Reporting coverage</h2>
        <p>
          <Link className="text-brand underline" href="/activity">
            Customer activity
          </Link>{" "}
          · {data.activity.signed} of {data.activity.total} users have signup dates. Last record update:{" "}
          {timestamp(data.activity.last)}. Imports are never added to booking signups.
        </p>
        <p>
          Excluded: {data.examples} seeded users and {data.samples} sample bookings.{" "}
          {data.baseline > 0 && (
            <Link className="text-brand underline" href="/campaigns/cmp_sl_nov_2026">
              Check {data.baseline} November baseline bookings against agreements.
            </Link>
          )}
        </p>
        <p>
          Dub leads are not signups. Shared links stay out of booking totals. Legacy clicks and signups
          without provenance are withheld pending review.
        </p>
        {[
          { label: "Legacy results to review", rows: data.review },
          { label: "Missing spend or funnel stages", rows: data.missing },
        ].map(({ label, rows }) => (
          <details key={label}>
            <summary className="cursor-pointer font-medium text-brand">
              {label} · {rows.length} of {data.live.length} non-dropped bookings
            </summary>
            <ul>
              {rows.map((r) => (
                <li key={r.id}>
                  <Link
                    className="underline"
                    href={`/campaigns/${encodeURIComponent(r.campaignId)}#booking-${encodeURIComponent(r.id)}`}
                  >
                    {r.campaign.name} · {r.creator.name}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </section>
      <History data={data} days={days} />
    </div>
  );
}

function History({ data, days }: { data: Health; days: number }) {
  const { selected, options, points, today } = data;
  const title = <h2 className="text-lg font-semibold text-neutral-950">Source trends</h2>;
  if (!selected)
    return (
      <section className={panel}>
        {title}
        <p>No dated observations yet. Trends start with the first measured sync.</p>
      </section>
    );
  const { current, prior, change } = trend(points, selected.kind, days, today);
  const peak = Math.max(1, ...points.map((p) => p.value));
  const daily = selected.kind === "daily";
  return (
    <section className={`${panel} space-y-4`}>
      {title}
      <form className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 basis-64">
          Source and metric
          <select
            className="mt-1 block w-full rounded-lg border p-2"
            name="series"
            defaultValue={selected.key}
          >
            {options.map((s) => (
              <option key={s.key} value={s.key}>
                {s.source} · {s.label} · {s.metric}
                {s.shared && " · shared link"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Period
          <select className="mt-1 block rounded-lg border p-2" name="days" defaultValue={days}>
            {[7, 30, 90].map((n) => (
              <option key={n} value={n}>
                {n} days
              </option>
            ))}
          </select>
        </label>
        <button className="rounded-lg bg-brand px-4 py-2 text-white">Apply</button>
      </form>
      {selected.shared && <p>Shared link · These counters are not assigned to any booking.</p>}
      <p>
        {daily
          ? "Brand daily totals · Asia/Colombo"
          : "Cumulative snapshots · end-of-period levels, not daily gains · UTC"}
        . Completed days only. Gaps mean no measurement.
      </p>
      <p>
        Tracking since {selected.since} · Last observed {selected.latest}
        {points.at(-1)?.day === today && ` (${points.at(-1)?.value.toLocaleString("en-US")} today)`}
      </p>
      <div className="flex flex-wrap gap-x-8 gap-y-2">
        {[current, prior].map((p, i) => (
          <div key={i}>
            <p>
              {i ? "Previous" : "Latest"} · {p.covered}/{days} days
            </p>
            <strong className="text-xl">{p.value?.toLocaleString("en-US") ?? "Incomplete"}</strong>
          </div>
        ))}
        <div>
          Change
          <p className="text-xl font-semibold">
            {change != null ? `${change > 0 ? "+" : ""}${change.toFixed(1)}%` : "Unavailable"}
          </p>
        </div>
      </div>
      <div aria-hidden="true">
        <div className="flex h-32 items-end gap-px border-b border-neutral-300">
          {current.rows.map((r) => (
            <div
              key={r.day}
              className="flex-1 rounded-t-sm bg-brand"
              style={{ height: r.value == null ? 0 : `max(2px, ${(100 * r.value) / peak}%)` }}
              title={`${r.day}: ${r.value ?? "No data"}`}
            />
          ))}
        </div>
        <div className="flex justify-between text-xs">
          <span>{current.rows[0].day}</span>
          <span>{current.rows[days - 1].day}</span>
        </div>
      </div>
      <details>
        <summary className="cursor-pointer text-brand">Daily observations and previous period</summary>
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left tabular-nums">
            <thead>
              <tr>
                <th>Date</th>
                <th>Value</th>
                <th>Previous date</th>
                <th>Value</th>
              </tr>
            </thead>
            <tbody>
              {current.rows.map((r, i) => (
                <tr key={r.day}>
                  <td className="pr-4">{r.day}</td>
                  <td className="pr-4">{r.value ?? "—"}</td>
                  <td className="pr-4">{prior.rows[i].day}</td>
                  <td>{prior.rows[i].value ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
