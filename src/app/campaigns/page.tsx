import { getSessionUser } from "@/auth";
import Link from "next/link";
import WorkflowError from "@/app/campaigns/WorkflowError";
import { Badge } from "@/components/fields";
import { db, schema } from "@/lib/db";
import { getSelectedRegionId } from "@/lib/regions";
import { scopeRegion } from "@/lib/region-overview";
import {
  CAMPAIGN_STATUS_LABEL,
  CAMPAIGN_STATUS_STYLE,
  campaignTotals,
  dateRange,
  formatCount,
  formatUsd,
  lodgeProgress,
  lodgeSummary,
} from "@/lib/campaigns";
import { loadMetaAdsTotals, metaAdsConfig } from "@/lib/meta-ads";

export const dynamic = "force-dynamic";

function loadCampaigns(selected: string) {
  return db.query.campaigns.findMany({
    where: scopeRegion(schema.campaigns.regionId, selected),
    orderBy: (c, { desc }) => desc(c.createdAt),
    with: { region: { columns: { name: true } }, bookings: { with: { deliverables: true } } },
  });
}

export default async function CampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ creator?: string }>;
}) {
  const operator = (await getSessionUser())?.role === "operator";
  const creator = operator ? (await searchParams).creator : undefined;
  const query = creator ? `?creator=${encodeURIComponent(creator)}` : "";
  let campaigns: Awaited<ReturnType<typeof loadCampaigns>> = [];
  let loadError = false;
  let metaAds = await loadMetaAdsTotals({
    since: null,
    until: new Date().toISOString().slice(0, 10),
  }).catch(() => null);
  try {
    campaigns = await loadCampaigns(await getSelectedRegionId());
  } catch (err) {
    console.error(err);
    loadError = true;
  }

  const creatorSpend = campaigns.reduce((sum, c) => {
    const spend = campaignTotals(c.bookings).spendUsd;
    return sum + (spend ?? 0);
  }, 0);

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Campaigns</h1>
        {operator && (
          <Link
            href={`/campaigns/new${query}`}
            className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-brand-dark"
          >
            New campaign
          </Link>
        )}
      </div>
      <p className="mt-2 text-sm text-neutral-600">
        Lifetime results · USD spend and verified signups show bookings with data / eligible bookings.
      </p>
      {metaAds && (
        <div className="mt-4 grid gap-3 rounded-xl border border-neutral-200 bg-white p-4 text-sm sm:grid-cols-4">
          <div>
            <div className="text-xs text-neutral-500">Creator spend</div>
            <div className="mt-1 font-semibold tabular-nums">{formatUsd(creatorSpend || null)}</div>
          </div>
          <div>
            <div className="text-xs text-neutral-500">
              Meta Ads spend
              {!metaAds.configured && " · setup needed"}
            </div>
            <div className="mt-1 font-semibold tabular-nums">
              {metaAds.configured ? formatUsd(metaAds.spend || null) : "—"}
            </div>
          </div>
          <div>
            <div className="text-xs text-neutral-500">Combined spend</div>
            <div className="mt-1 font-semibold tabular-nums">
              {formatUsd(
                metaAds.configured || creatorSpend
                  ? creatorSpend + (metaAds.configured ? metaAds.spend : 0)
                  : null,
              )}
            </div>
          </div>
          <div>
            <div className="text-xs text-neutral-500">
              Meta Ads results · act_{metaAdsConfig().adAccountId}
            </div>
            <div className="mt-1 font-semibold tabular-nums">
              {metaAds.configured
                ? (metaAds.results || metaAds.leads).toLocaleString("en-US")
                : "—"}
            </div>
          </div>
        </div>
      )}
      {creator && (
        <p className="mt-3 text-sm">
          Choose a campaign to review the package and fee before booking.{" "}
          <Link className="text-brand" href="/campaigns">
            Cancel
          </Link>
        </p>
      )}

      {loadError && (
        <div className="mt-6">
          <WorkflowError operator={operator} />
        </div>
      )}

      <div className="mt-6 overflow-x-auto rounded-xl border border-neutral-200 bg-white">
        <table className="w-full min-w-[920px] text-sm">
          <thead className="border-b border-neutral-200 text-left text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="p-3 font-medium">Campaign</th>
              <th className="p-3 font-medium">Status</th>
              <th className="p-3 text-right font-medium">Creators</th>
              <th className="p-3 text-right font-medium">Agreed spend</th>
              <th className="p-3 text-right font-medium">Posts live</th>
              <th className="p-3 font-medium">Lodge</th>
              <th className="p-3 text-right font-medium">Signups</th>
              <th className="p-3 text-right font-medium">Per signup</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {campaigns.length === 0 && !loadError && (
              <tr>
                <td colSpan={8} className="p-4 text-neutral-600">
                  No campaigns in this region.
                </td>
              </tr>
            )}
            {campaigns.map((c) => {
              const t = campaignTotals(c.bookings);
              const lodged = lodgeSummary(lodgeProgress(c.bookings));
              const booking = c.bookings.find((b) => b.creatorId === creator);
              return (
                <tr key={c.id} className="hover:bg-brand-50/50">
                  <td className="p-3">
                    <Link
                      href={`/campaigns/${c.id}${booking ? `#booking-${booking.id}` : creator ? `${query}#add-booking` : ""}`}
                      className="font-medium hover:text-brand"
                    >
                      {c.name}
                      {booking && " · Already booked"}
                    </Link>
                    <div className="mt-0.5 text-neutral-600">
                      {c.region?.name ?? "Unassigned"} · {dateRange(c.startDate, c.endDate)}
                    </div>
                  </td>
                  <td className="p-3">
                    <Badge className={CAMPAIGN_STATUS_STYLE[c.status]}>
                      {CAMPAIGN_STATUS_LABEL[c.status]}
                    </Badge>
                  </td>
                  <td className="p-3 text-right">{t.creators}</td>
                  <td className="whitespace-nowrap p-3 text-right">
                    {formatUsd(t.spendUsd)}
                    <div className="text-xs text-neutral-500">
                      {t.coverage.spendUsd}/{t.creators}
                    </div>
                  </td>
                  <td className="p-3 text-right">
                    {t.live}/{t.promised}
                    {t.missed > 0 && <span className="ml-1 text-red-700">({t.missed} missed)</span>}
                  </td>
                  <td className="p-3 text-neutral-600">{lodged ?? "Not lodged"}</td>
                  <td className="p-3 text-right">
                    {formatCount(t.signups)}
                    <div className="text-xs text-neutral-500">
                      {t.coverage.signups}/{t.creators}
                    </div>
                  </td>
                  <td className="whitespace-nowrap p-3 text-right">
                    {formatUsd(t.costPerSignupUsd)}
                    <div className="text-xs text-neutral-500">{t.coverage.costPerSignupUsd} matched</div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
