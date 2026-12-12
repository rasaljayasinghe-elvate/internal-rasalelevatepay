import { db, schema } from "@/lib/db";
import { campaignTotals } from "@/lib/campaigns";
import { listRegions, type RegionRow } from "@/lib/regions";

export type RegionOverviewRow = {
  region: RegionRow;
  activeCreators: number;
  totalSpendUsd: number | null;
  views: number | null;
  clicks: number | null;
  signups: number | null;
  kycCompletions: number | null;
  fundedAccounts: number | null;
  cpaUsd: number | null;
  costPerFundedUsd: number | null;
};

export async function loadRegionOverview(): Promise<RegionOverviewRow[]> {
  const regions = await listRegions();
  const campaigns = await db.query.campaigns.findMany({
    with: {
      bookings: { with: { deliverables: true, creator: true } },
    },
  });
  const creators = await db.select().from(schema.creators);

  return regions.map((region) => {
    const regionCampaigns = campaigns.filter((c) => c.regionId === region.id);
    const bookings = regionCampaigns.flatMap((c) => c.bookings);
    const totals = campaignTotals(bookings);
    const activeCreators = creators.filter(
      (c) => c.regionId === region.id && (c.decision === "buy_now" || c.decision === "test"),
    ).length;

    const spendUsd = totals.spendUsd;
    return {
      region,
      activeCreators,
      totalSpendUsd: spendUsd,
      views: totals.views,
      clicks: totals.clicks,
      signups: totals.signups,
      kycCompletions: totals.kycCompletions,
      fundedAccounts: totals.firstDeposits,
      cpaUsd: totals.costPerSignupUsd,
      costPerFundedUsd: totals.costPerFundedUsd,
    };
  });
}
