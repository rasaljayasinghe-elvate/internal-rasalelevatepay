import { eq, ne } from "drizzle-orm";
import { discoverCreatorsForRegion } from "@/lib/apify";
import { syncDubAttribution } from "@/lib/dub";
import { db, schema } from "@/lib/db";
import { syncRegionMetaContent } from "@/lib/meta";
import { syncMetaAdsInsights } from "@/lib/meta-ads";
import { metricoolConfig, pullBrandTotals } from "@/lib/metricool";
import { listRegions } from "@/lib/regions";
import { shiftDay } from "@/lib/trends";

export type ScheduledSyncResult = {
  ok: boolean;
  ranAt: string;
  meta: { upserted: number; errors: string[] };
  metaAds: { upserted: number; errors: string[]; skipped?: boolean };
  dub: { updated: number; errors: string[] };
  metricool: { refreshed: number; errors: string[] };
  discovery: { upserted: number; errors: string[] };
};

/**
 * Full growth-data sync: Meta Graph, Meta Ads, Dub, Metricool, Apify.
 * Each source isolates its own failures so one outage does not abort the rest.
 */
export async function runScheduledSync(): Promise<ScheduledSyncResult> {
  const regions = await listRegions();
  const active = regions.filter((r) => r.status === "live" || r.status === "pilot");

  const meta = { upserted: 0, errors: [] as string[] };
  for (const region of active) {
    try {
      const result = await syncRegionMetaContent(region);
      meta.upserted += result.upserted;
      meta.errors.push(...result.errors);
    } catch (err) {
      meta.errors.push(
        `${region.code}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  let metaAds: ScheduledSyncResult["metaAds"] = {
    upserted: 0,
    errors: [],
  };
  try {
    metaAds = await syncMetaAdsInsights();
  } catch (err) {
    metaAds = {
      upserted: 0,
      errors: [err instanceof Error ? err.message : String(err)],
    };
  }

  let dub: ScheduledSyncResult["dub"] = { updated: 0, errors: [] };
  try {
    dub = await syncDubAttribution();
  } catch (err) {
    dub = {
      updated: 0,
      errors: [err instanceof Error ? err.message : String(err)],
    };
  }

  const metricool = await syncMetricoolCampaigns();

  const discovery = { upserted: 0, errors: [] as string[] };
  for (const region of active) {
    try {
      const result = await discoverCreatorsForRegion({ region });
      discovery.upserted += result.upserted;
      discovery.errors.push(...result.errors);
    } catch (err) {
      discovery.errors.push(
        `${region.code}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  return {
    ok: true,
    ranAt: new Date().toISOString(),
    meta,
    metaAds,
    dub,
    metricool,
    discovery,
  };
}

async function syncMetricoolCampaigns(): Promise<{
  refreshed: number;
  errors: string[];
}> {
  const config = metricoolConfig();
  if (!config.configured) {
    return { refreshed: 0, errors: ["Metricool credentials are not set"] };
  }

  const campaigns = await db.query.campaigns.findMany({
    where: ne(schema.campaigns.status, "closed"),
    with: { bookings: { with: { deliverables: true } } },
  });

  const errors: string[] = [];
  let refreshed = 0;
  const today = new Date().toISOString().slice(0, 10);

  for (const campaign of campaigns) {
    const blogId = campaign.metricoolBlogId || config.blogId;
    if (!blogId) continue;

    try {
      const goLives = campaign.bookings
        .map((b) => b.goLiveDate)
        .filter((d): d is string => !!d)
        .sort();
      const from = campaign.startDate ?? goLives[0] ?? shiftDay(today, -30);
      const end = campaign.endDate ?? goLives.at(-1) ?? today;
      const to = end < today ? end : today;
      const networks = [
        ...new Set(
          campaign.bookings
            .filter((b) => b.status !== "dropped")
            .flatMap((b) => b.deliverables.map((d) => d.platform)),
        ),
      ];

      const snapshot = await pullBrandTotals({
        blogId,
        from,
        to: to < from ? from : to,
        networks,
      });
      await db
        .update(schema.campaigns)
        .set({ metricoolSnapshot: snapshot })
        .where(eq(schema.campaigns.id, campaign.id));
      refreshed++;
      if (snapshot.error && snapshot.series.length === 0) {
        errors.push(`${campaign.name}: ${snapshot.error}`);
      }
    } catch (err) {
      errors.push(
        `${campaign.name}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  if (!refreshed && !errors.length) {
    errors.push("No campaigns with a Metricool blog id to refresh");
  }

  return { refreshed, errors };
}
