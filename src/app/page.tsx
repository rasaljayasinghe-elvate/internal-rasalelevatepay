import Link from "next/link";
import { DataError } from "@/components/DataError";
import { Badge } from "@/components/fields";
import { formatCount, formatUsd } from "@/lib/campaigns";
import { databaseErrorMessage } from "@/lib/db";
import { loadRegionOverview, type RegionOverviewRow } from "@/lib/region-overview";
import { REGION_STATUS_LABEL, REGION_STATUS_STYLE } from "@/lib/regions";

export const dynamic = "force-dynamic";

export default async function Home() {
  let rows: RegionOverviewRow[] = [];
  let loadError: string | null = null;
  try {
    rows = await loadRegionOverview();
  } catch (err) {
    loadError = databaseErrorMessage(err);
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-neutral-500">
            Elevate Pay · Multi-region
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Control Centre</h1>
          <p className="mt-1 max-w-2xl text-sm text-neutral-600">
            Side-by-side view of creator spend, funnel outcomes, and market status across live and
            LatAm expansion regions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/discovery"
            className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm font-medium hover:border-brand"
          >
            Discovery queue
          </Link>
          <Link
            href="/calls"
            className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark"
          >
            Call Insights
          </Link>
        </div>
      </div>

      {loadError && (
        <div className="mt-6">
          <DataError message={loadError} />
        </div>
      )}

      <section className="mt-6 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-4 py-3 font-medium">Region</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Active creators</th>
              <th className="px-4 py-3 text-right font-medium">Spend (USD)</th>
              <th className="px-4 py-3 text-right font-medium">Views</th>
              <th className="px-4 py-3 text-right font-medium">Clicks</th>
              <th className="px-4 py-3 text-right font-medium">Signups</th>
              <th className="px-4 py-3 text-right font-medium">KYC</th>
              <th className="px-4 py-3 text-right font-medium">Funded</th>
              <th className="px-4 py-3 text-right font-medium">CPA</th>
              <th className="px-4 py-3 text-right font-medium">Cost / funded</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {rows.length === 0 && !loadError && (
              <tr>
                <td colSpan={11} className="px-4 py-8 text-neutral-600">
                  No regions yet. Run <code className="rounded bg-neutral-100 px-1">npm run db:seed</code>{" "}
                  after applying the schema.
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.region.id} className="hover:bg-brand-50/40">
                <td className="px-4 py-3">
                  <div className="font-medium">{row.region.name}</div>
                  <div className="text-xs text-neutral-500">{row.region.code}</div>
                </td>
                <td className="px-4 py-3">
                  <Badge className={REGION_STATUS_STYLE[row.region.status]}>
                    {REGION_STATUS_LABEL[row.region.status]}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{row.activeCreators}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatUsd(row.totalSpendUsd)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCount(row.views)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCount(row.clicks)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCount(row.signups)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCount(row.kycCompletions)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCount(row.fundedAccounts)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatUsd(row.cpaUsd)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatUsd(row.costPerFundedUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <QuickLink
          href="/content"
          title="Content Intelligence"
          body="Meta Graph posts & Reels per region, with Metricool fallback."
        />
        <QuickLink
          href="/attribution"
          title="Attribution & Funnel"
          body="Dub clicks joined to spend, signups, KYC, and funded accounts."
        />
        <QuickLink
          href="/discovery"
          title="Creator Discovery"
          body="Apify discovery + AI vetting with a human review queue."
        />
      </div>
    </div>
  );
}

function QuickLink({ href, title, body }: { href: string; title: string; body: string }) {
  return (
    <Link
      href={href}
      className="rounded-2xl border border-neutral-200 bg-white p-5 transition-colors hover:border-brand"
    >
      <div className="font-semibold">{title}</div>
      <p className="mt-1 text-sm text-neutral-600">{body}</p>
    </Link>
  );
}
