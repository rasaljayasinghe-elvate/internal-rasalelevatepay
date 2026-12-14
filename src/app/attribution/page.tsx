import Link from "next/link";
import { getSessionUser } from "@/auth";
import { Funnel, Metrics, recordsLink } from "@/components/Acquisition";
import { DataError } from "@/components/DataError";
import { Panel, ReportHeader } from "@/components/Reporting";
import { bookingMetrics, formatUsd } from "@/lib/campaigns";
import { databaseErrorMessage } from "@/lib/db";
import { dubConfig } from "@/lib/dub";
import {
  loadRegionOverview,
  metrics,
  missingResults,
  type Metric,
} from "@/lib/region-overview";
import { getSelectedRegionId } from "@/lib/regions";
import AttributionSyncButton from "./AttributionSyncButton";

export default async function AttributionPage({
  searchParams,
}: PageProps<"/attribution">) {
  const [selected, user, query] = await Promise.all([
    getSelectedRegionId(),
    getSessionUser(),
    searchParams,
  ]);
  let report;
  try {
    report = await loadRegionOverview(selected);
  } catch (error) {
    return <DataError message={databaseErrorMessage(error)} />;
  }
  const metric =
    typeof query.metric === "string" && Object.hasOwn(metrics, query.metric)
      ? metrics[query.metric as Metric]
      : null;
  const market = report.byMarket
    ? report.breakdown.find((b) => b.id === query.market)
    : undefined;
  const rows = market
    ? report.rows.filter((b) => b.regionKey === market.id)
    : report.rows;
  const missing = query.metric === "missing";
  const shown = missing
    ? rows.filter(missingResults)
    : metric
      ? rows.filter(metric.has)
      : rows;
  return (
    <>
      <ReportHeader
        title="Acquisition funnel"
        note={`${market ? market.name + " · " : ""}Lifetime booking results · USD · Excludes dropped bookings`}
        action={
          user?.role === "operator" &&
          dubConfig().configured && <AttributionSyncButton />
        }
      />
      <div className="space-y-5">
        <Metrics
          rows={rows}
          market={market?.id}
          keys={[
            "spendUsd",
            "costPerSignupUsd",
            "firstDeposits",
            "costPerFundedUsd",
          ]}
        />
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <Funnel rows={rows} market={market?.id} />
          <Panel title="What counts here">
            <div className="space-y-3 text-sm leading-6 text-neutral-600">
              <p>
                Results come from campaign bookings. Clicks can include uniquely
                matched Dub links. Dub leads and customer activity imports do
                not count as signups.
              </p>
              <p>
                Costs use only bookings reporting both USD spend and the
                outcome, including zero outcomes. Bars below the cards show
                reporting coverage.
              </p>
              <Link
                className="block font-medium text-brand"
                href={recordsLink("missing", market?.id)}
              >
                See missing results ({rows.filter(missingResults).length}) →
              </Link>
              <Link className="block text-brand" href="/data-health">
                Check data sources →
              </Link>
            </div>
          </Panel>
        </div>
        <div id="records" className="scroll-mt-24">
          <Panel
            title={
              missing
                ? "Missing results"
                : metric
                  ? `${metric.label} · contributing bookings`
                  : "Bookings"
            }
            note={`${shown.length} of ${rows.length} bookings · Select a campaign to review its results.`}
            action={
              (market || missing || metric) && (
                <Link
                  className="text-sm text-brand"
                  href="/attribution#records"
                >
                  Clear filters
                </Link>
              )
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm whitespace-nowrap tabular-nums">
                <thead>
                  <tr>
                    {[
                      "Creator / campaign",
                      "Spend",
                      "Clicks",
                      "Signups",
                      "KYC",
                      "Funded",
                      "Cost / signup",
                      "Cost / funded",
                      "Deposit volume",
                    ].map((label) => (
                      <th
                        key={label}
                        className="p-2 text-xs font-medium text-neutral-500 first:text-left"
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((b) => {
                    const m = bookingMetrics(b);
                    return (
                      <tr
                        key={b.id}
                        className="border-t border-neutral-100 hover:bg-brand-50/40"
                      >
                        <th scope="row" className="p-2 text-left font-medium">
                          <Link href={`/creators/${b.creatorId}`}>
                            {b.creatorName}
                          </Link>
                          <Link
                            className="block text-xs text-brand"
                            href={b.href}
                          >
                            {b.campaignName} · {b.market} →
                          </Link>
                        </th>
                        {[
                          formatUsd(m.spendUsd),
                          b.clicks,
                          b.signups,
                          b.kycCompletions,
                          b.firstDeposits,
                          formatUsd(m.costPerSignupUsd),
                          formatUsd(m.costPerFundedUsd),
                          formatUsd(b.depositedVolumeUsd),
                        ].map((v, i) => (
                          <td key={i} className="p-2">
                            {v ?? "—"}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {!shown.length && (
              <p className="p-4 text-sm text-neutral-500">
                No bookings match this selection.
              </p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
