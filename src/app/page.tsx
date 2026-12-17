import Link from "next/link";
import { getSessionUser } from "@/auth";
import { Funnel, Metrics } from "@/components/Acquisition";
import { DataError } from "@/components/DataError";
import { DateRangeSelector } from "@/components/DateRangeSelector";
import { MetaAdsMetrics } from "@/components/MetaAdsMetrics";
import { OverviewTrends } from "@/components/OverviewTrends";
import { Bars, Panel, ReportHeader } from "@/components/Reporting";
import { SyncStatusStrip } from "@/components/SyncStatusStrip";
import { formatUsd, campaignTotals } from "@/lib/campaigns";
import { databaseErrorMessage } from "@/lib/db";
import { parseDateRangeKey } from "@/lib/date-range";
import { loadMetaAdsTotals } from "@/lib/meta-ads";
import { loadOverviewTrends } from "@/lib/overview-trends";
import {
  loadRegionOverview,
  missingResults,
  overdue,
  pendingReviews,
} from "@/lib/region-overview";
import { getSelectedRegionId } from "@/lib/regions";
import { loadSyncStatus } from "@/lib/sync-status";

export default async function Home({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const selected = await getSelectedRegionId();
  const range = parseDateRangeKey(
    typeof params.range === "string" ? params.range : null,
  );
  const rank = params.rank === "funded" ? "firstDeposits" : "spendUsd";
  const viewer = await getSessionUser();

  let report;
  let reviews;
  let ads;
  let trends;
  let syncStatus;
  try {
    [report, reviews, syncStatus] = await Promise.all([
      loadRegionOverview(selected, range),
      pendingReviews(selected),
      loadSyncStatus(),
    ]);
    const window = report.window;
    [ads, trends] = await Promise.all([
      loadMetaAdsTotals({ since: window.since, until: window.until }),
      loadOverviewTrends(window),
    ]);
  } catch (error) {
    return <DataError message={databaseErrorMessage(error)} />;
  }

  const { rows, breakdown, byMarket, window } = report;
  const totals = campaignTotals(rows);
  const tasks = [
    {
      label: "Overdue deliverables",
      count: overdue(rows).length,
      href: "/work",
    },
    {
      label: "Creators awaiting review",
      count: reviews,
      href: "/discovery?status=pending",
    },
    {
      label: "Bookings missing results",
      count: rows.filter(missingResults).length,
      href: "/attribution?metric=missing#records",
    },
  ];
  const ranked = breakdown
    .filter((b) => b[rank] != null)
    .sort((a, b) => (b[rank] ?? 0) - (a[rank] ?? 0));

  const rangeNote =
    window.since == null
      ? "All-time campaign results"
      : `${window.since} → ${window.until}`;

  return (
    <>
      <ReportHeader
        title="Overview"
        note={`${rangeNote} · Creator spend in USD · Dropped bookings excluded`}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <DateRangeSelector selected={range} rank={rank === "firstDeposits" ? "funded" : undefined} />
            <Link
              href="/attribution"
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark"
            >
              View acquisition →
            </Link>
          </div>
        }
      />
      <div className="space-y-5">
        <SyncStatusStrip
          sources={syncStatus}
          canSync={viewer?.role === "operator"}
        />
        <Metrics
          rows={rows}
          keys={["spendUsd", "signups", "firstDeposits", "costPerFundedUsd"]}
        />
        <MetaAdsMetrics ads={ads} creatorSpend={totals.spendUsd} />
        <OverviewTrends points={trends} />
        <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
          <div className="contents lg:block">
            <div className="order-last lg:order-first">
              <Funnel rows={rows} />
            </div>
          </div>
          <Panel
            title="Needs attention"
            note="Open a queue to see the records behind each count."
          >
            <ul className="divide-y divide-neutral-100">
              {tasks.map((t) => (
                <li key={t.href}>
                  <Link
                    href={t.href}
                    className="flex items-center gap-3 py-4 text-sm font-medium hover:text-brand"
                  >
                    <span
                      className={`min-w-9 rounded-lg px-2 py-1.5 text-center tabular-nums ${!t.count ? "bg-neutral-100 text-neutral-500" : t.href === "/work" ? "bg-amber-50 text-amber-800" : "bg-brand-50 text-brand"}`}
                    >
                      {t.count}
                    </span>
                    {t.label}
                    <span className="ml-auto text-neutral-400">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
        <Panel
          title={byMarket ? "Compare regions" : "Compare campaigns"}
          note="Ranked by reported results only · filtered to the selected range"
          action={
            <div className="flex rounded-lg bg-canvas p-1 text-xs font-medium">
              {(["spendUsd", "firstDeposits"] as const).map((key) => {
                const params = new URLSearchParams();
                if (range !== "30d") params.set("range", range);
                if (key === "firstDeposits") params.set("rank", "funded");
                const href = params.size ? `/?${params}` : "/";
                return (
                  <Link
                    key={key}
                    scroll={false}
                    aria-current={key === rank ? "true" : undefined}
                    className={`rounded-md px-3 py-2 ${key === rank ? "bg-white text-brand shadow-xs" : ""}`}
                    href={href}
                  >
                    {key === "spendUsd" ? "Spend (USD)" : "Funded"}
                  </Link>
                );
              })}
            </div>
          }
        >
          <Bars
            usd={rank === "spendUsd"}
            rows={ranked.map((b) => ({
              label: b.name,
              value: b[rank],
              href: byMarket
                ? `/attribution?market=${encodeURIComponent(b.id)}#records`
                : `/campaigns/${encodeURIComponent(b.id)}`,
            }))}
          />
          <details className="mt-4 border-t border-neutral-100 pt-4 text-sm">
            <summary className="cursor-pointer font-medium text-brand">
              View breakdown · {breakdown.length}{" "}
              {byMarket ? "regions" : "campaigns"}
            </summary>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-right whitespace-nowrap tabular-nums">
                <thead>
                  <tr>
                    {[
                      byMarket ? "Region" : "Campaign",
                      "Booked creators",
                      "Spend",
                      "Views",
                      "Clicks",
                      "Signups",
                      "KYC",
                      "Funded",
                      "Cost / signup",
                      "Cost / funded",
                    ].map((label) => (
                      <th
                        key={label}
                        className="p-2 text-xs text-neutral-500 first:text-left"
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {breakdown.map((b) => (
                    <tr key={b.id} className="border-t border-neutral-100">
                      <th scope="row" className="p-2 text-left font-medium">
                        {b.name}{" "}
                        <span className="text-xs text-neutral-500">
                          {b.status}
                        </span>
                      </th>
                      {[
                        b.booked,
                        formatUsd(b.spendUsd),
                        b.views,
                        b.clicks,
                        b.signups,
                        b.kycCompletions,
                        b.firstDeposits,
                        formatUsd(b.costPerSignupUsd),
                        formatUsd(b.costPerFundedUsd),
                      ].map((v, i) => (
                        <td key={i} className="p-2">
                          {v ?? "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </Panel>
        <Link className="text-sm font-medium text-brand" href="/data-health">
          Check source coverage and sync history →
        </Link>
      </div>
    </>
  );
}
