// Meta Marketing API — daily campaign-level insights for the bloom ad account.
// Docs: https://developers.facebook.com/docs/marketing-api/insights

import { and, eq, gte, lte, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { saveHistory, trackSync } from "./history";
import { shiftDay } from "./trends";

const GRAPH = "https://graph.facebook.com/v21.0";
const DEFAULT_AD_ACCOUNT_ID = "771224225062615";

export type MetaAdsConfig = {
  accessToken: string;
  adAccountId: string;
  actId: string;
  configured: boolean;
};

export function metaAdsConfig(): MetaAdsConfig {
  const accessToken =
    process.env.META_ADS_ACCESS_TOKEN?.trim() ||
    process.env.META_ACCESS_TOKEN?.trim() ||
    "";
  const raw =
    process.env.META_AD_ACCOUNT_ID?.trim() || DEFAULT_AD_ACCOUNT_ID;
  const adAccountId = raw.replace(/^act_/, "");
  return {
    accessToken,
    adAccountId,
    actId: `act_${adAccountId}`,
    configured: accessToken !== "",
  };
}

export function metaAdsSetupBannerVars(): string[] {
  return [
    "META_ADS_ACCESS_TOKEN (or META_ACCESS_TOKEN)",
    "META_AD_ACCOUNT_ID (optional, defaults to bloom 771224225062615)",
  ];
}

type InsightRow = {
  campaign_id?: string;
  campaign_name?: string;
  date_start?: string;
  date_stop?: string;
  spend?: string;
  impressions?: string;
  reach?: string;
  clicks?: string;
  cpc?: string;
  ctr?: string;
  actions?: { action_type: string; value: string }[];
  account_currency?: string;
};

function actionValue(
  actions: InsightRow["actions"],
  types: string[],
): number | null {
  if (!actions?.length) return null;
  let sum = 0;
  let found = false;
  for (const action of actions) {
    if (types.includes(action.action_type)) {
      const n = Number(action.value);
      if (Number.isFinite(n)) {
        sum += n;
        found = true;
      }
    }
  }
  return found ? sum : null;
}

async function graphGet<T>(
  path: string,
  token: string,
  params: Record<string, string>,
): Promise<T> {
  const url = new URL(`${GRAPH}${path}`);
  url.searchParams.set("access_token", token);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(25_000) });
  if (!res.ok) {
    throw new Error(`Meta Ads ${res.status}: ${(await res.text()).slice(0, 240)}`);
  }
  return (await res.json()) as T;
}

/**
 * Pull daily campaign-level insights for the configured ad account.
 * Failures are recorded in sync_runs and returned as errors — they never throw
 * out of the scheduled sync orchestrator.
 */
export async function syncMetaAdsInsights(options?: {
  since?: string;
  until?: string;
}): Promise<{ upserted: number; errors: string[]; skipped?: boolean }> {
  const config = metaAdsConfig();
  if (!config.configured) {
    return {
      upserted: 0,
      errors: ["META_ADS_ACCESS_TOKEN / META_ACCESS_TOKEN is not set"],
      skipped: true,
    };
  }

  return trackSync(
    "Meta Ads",
    config.adAccountId,
    () => pullDailyCampaignInsights(config, options),
    (result) => ({
      records: result.upserted,
      incomplete: result.errors.length > 0,
    }),
  );
}

async function pullDailyCampaignInsights(
  config: MetaAdsConfig,
  options?: { since?: string; until?: string },
): Promise<{ upserted: number; errors: string[] }> {
  const until = options?.until ?? new Date().toISOString().slice(0, 10);
  const since = options?.since ?? shiftDay(until, -30);
  const errors: string[] = [];
  let upserted = 0;

  try {
    let after: string | undefined;
    const rows: InsightRow[] = [];

    do {
      const params: Record<string, string> = {
        fields:
          "campaign_id,campaign_name,date_start,date_stop,spend,impressions,reach,clicks,cpc,ctr,actions,account_currency",
        level: "campaign",
        time_increment: "1",
        time_range: JSON.stringify({ since, until }),
        limit: "100",
      };
      if (after) params.after = after;

      const page = await graphGet<{
        data?: InsightRow[];
        paging?: { cursors?: { after?: string }; next?: string };
      }>(`/${config.actId}/insights`, config.accessToken, params);

      rows.push(...(page.data ?? []));
      after = page.paging?.next ? page.paging.cursors?.after : undefined;
    } while (after);

    const dailyTotals = new Map<
      string,
      { spend: number; clicks: number; leads: number; impressions: number }
    >();

    for (const row of rows) {
      const day = row.date_start;
      const campaignId = row.campaign_id;
      if (!day || !campaignId) continue;

      const spend = Number(row.spend ?? 0);
      const impressions = Number(row.impressions ?? 0);
      const reach = Number(row.reach ?? 0);
      const clicks = Number(row.clicks ?? 0);
      const cpc = row.cpc != null ? Number(row.cpc) : null;
      const ctr = row.ctr != null ? Number(row.ctr) : null;
      const leads = actionValue(row.actions, [
        "lead",
        "onsite_conversion.lead",
        "offsite_conversion.fb_pixel_lead",
        "complete_registration",
      ]);
      const linkClicks = actionValue(row.actions, ["link_click"]);
      const results =
        leads ??
        actionValue(row.actions, [
          "purchase",
          "omni_purchase",
          "offsite_conversion.fb_pixel_purchase",
        ]) ??
        linkClicks;

      const values = {
        adAccountId: config.adAccountId,
        campaignId,
        campaignName: row.campaign_name ?? null,
        day,
        spend: Number.isFinite(spend) ? String(spend) : "0",
        impressions: Number.isFinite(impressions) ? Math.round(impressions) : 0,
        reach: Number.isFinite(reach) ? Math.round(reach) : null,
        clicks: Number.isFinite(clicks) ? Math.round(clicks) : 0,
        cpc: cpc != null && Number.isFinite(cpc) ? String(cpc) : null,
        ctr: ctr != null && Number.isFinite(ctr) ? String(ctr) : null,
        leads: leads != null ? Math.round(leads) : null,
        results: results != null ? Math.round(results) : null,
        currency: row.account_currency ?? "USD",
        actions: (row.actions ?? null) as Record<string, unknown>[] | null,
        raw: row as Record<string, unknown>,
        syncedAt: new Date(),
      };

      const id = `meta_ads:${config.adAccountId}:${campaignId}:${day}`;
      await db
        .insert(schema.metaAdInsights)
        .values({ id, ...values })
        .onConflictDoUpdate({
          target: schema.metaAdInsights.id,
          set: values,
        });
      upserted++;

      const bucket = dailyTotals.get(day) ?? {
        spend: 0,
        clicks: 0,
        leads: 0,
        impressions: 0,
      };
      bucket.spend += Number.isFinite(spend) ? spend : 0;
      bucket.clicks += Number.isFinite(clicks) ? clicks : 0;
      bucket.leads += leads != null && Number.isFinite(leads) ? leads : 0;
      bucket.impressions += Number.isFinite(impressions) ? impressions : 0;
      dailyTotals.set(day, bucket);
    }

    await saveHistory(
      [...dailyTotals.entries()].flatMap(([day, totals]) =>
        (
          [
            ["spend", totals.spend],
            ["clicks", totals.clicks],
            ["leads", totals.leads],
            ["impressions", totals.impressions],
          ] as const
        )
          .filter(([, value]) => Number.isFinite(value) && value >= 0)
          .map(([metric, value]) => ({
            source: "Meta Ads" as const,
            scope: config.adAccountId,
            metric,
            kind: "daily" as const,
            day,
            value,
          })),
      ),
    );
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
  }

  return { upserted, errors };
}

export type MetaAdsTotals = {
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  leads: number;
  results: number;
  campaigns: number;
  days: number;
  configured: boolean;
  error?: string;
};

/** Aggregate Meta Ads metrics for a date window (inclusive). */
export async function loadMetaAdsTotals(range: {
  since: string | null;
  until: string;
}): Promise<MetaAdsTotals> {
  const config = metaAdsConfig();
  const empty: MetaAdsTotals = {
    spend: 0,
    impressions: 0,
    reach: 0,
    clicks: 0,
    leads: 0,
    results: 0,
    campaigns: 0,
    days: 0,
    configured: config.configured,
  };
  if (!config.configured) {
    return { ...empty, error: "Meta Ads token not configured" };
  }

  try {
    const t = schema.metaAdInsights;
    const where = and(
      eq(t.adAccountId, config.adAccountId),
      lte(t.day, range.until),
      range.since ? gte(t.day, range.since) : undefined,
    );

    const [agg] = await db
      .select({
        spend: sql<string>`coalesce(sum(${t.spend}::numeric), 0)`,
        impressions: sql<string>`coalesce(sum(${t.impressions}), 0)`,
        reach: sql<string>`coalesce(sum(${t.reach}), 0)`,
        clicks: sql<string>`coalesce(sum(${t.clicks}), 0)`,
        leads: sql<string>`coalesce(sum(${t.leads}), 0)`,
        results: sql<string>`coalesce(sum(${t.results}), 0)`,
        campaigns: sql<string>`count(distinct ${t.campaignId})`,
        days: sql<string>`count(distinct ${t.day})`,
      })
      .from(t)
      .where(where);

    return {
      spend: Number(agg?.spend ?? 0),
      impressions: Number(agg?.impressions ?? 0),
      reach: Number(agg?.reach ?? 0),
      clicks: Number(agg?.clicks ?? 0),
      leads: Number(agg?.leads ?? 0),
      results: Number(agg?.results ?? 0),
      campaigns: Number(agg?.campaigns ?? 0),
      days: Number(agg?.days ?? 0),
      configured: true,
    };
  } catch (err) {
    console.error("loadMetaAdsTotals failed:", err);
    return {
      ...empty,
      error: "Meta Ads metrics unavailable",
    };
  }
}

/** Daily series for Overview trend charts. */
export async function loadMetaAdsDailySeries(range: {
  since: string | null;
  until: string;
}): Promise<{ day: string; spend: number; clicks: number; leads: number }[]> {
  const config = metaAdsConfig();
  if (!config.configured) return [];

  try {
    const t = schema.metaAdInsights;
    const where = and(
      eq(t.adAccountId, config.adAccountId),
      lte(t.day, range.until),
      range.since ? gte(t.day, range.since) : undefined,
    );

    const rows = await db
      .select({
        day: t.day,
        spend: sql<string>`coalesce(sum(${t.spend}::numeric), 0)`,
        clicks: sql<string>`coalesce(sum(${t.clicks}), 0)`,
        leads: sql<string>`coalesce(sum(${t.leads}), 0)`,
      })
      .from(t)
      .where(where)
      .groupBy(t.day)
      .orderBy(t.day);

    return rows.map((r) => ({
      day: r.day,
      spend: Number(r.spend),
      clicks: Number(r.clicks),
      leads: Number(r.leads),
    }));
  } catch (err) {
    console.error("loadMetaAdsDailySeries failed:", err);
    return [];
  }
}
