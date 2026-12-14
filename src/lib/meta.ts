// Meta Graph API helpers for Elevate Pay brand Instagram / Facebook content.
// Docs: https://developers.facebook.com/docs/graph-api/

import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { RegionRow } from "@/lib/regions";
import { snapshot, trackSync } from "./history";

const GRAPH = "https://graph.facebook.com/v21.0";

export type MetaConfig = {
  accessToken: string;
  configured: boolean;
};

export function metaConfig(): MetaConfig {
  const accessToken = process.env.META_ACCESS_TOKEN?.trim() || "";
  return { accessToken, configured: accessToken !== "" };
}

export function metaSetupBannerVars(): string[] {
  return [
    "META_ACCESS_TOKEN",
    "regions.meta_ig_account_id (per region)",
    "regions.meta_fb_page_id (per region)",
    "regions.meta_ad_account_id (optional, for boosted spend)",
  ];
}

type GraphMedia = {
  id: string;
  caption?: string;
  media_type?: string;
  media_product_type?: string;
  permalink?: string;
  timestamp?: string;
  like_count?: number;
  comments_count?: number;
};

type InsightsMap = Record<string, number>;

async function graphGet<T>(path: string, token: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${GRAPH}${path}`);
  url.searchParams.set("access_token", token);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Meta Graph ${res.status}: ${await res.text()}`);
  }
  return (await res.json()) as T;
}

async function fetchMediaInsights(
  mediaId: string,
  token: string,
  metrics: string[],
): Promise<InsightsMap | null> {
  try {
    const data = await graphGet<{ data?: { name: string; values?: { value: number }[] }[] }>(
      `/${mediaId}/insights`,
      token,
      { metric: metrics.join(",") },
    );
    const out: InsightsMap = {};
    for (const row of data.data ?? []) {
      const value = row.values?.[0]?.value;
      if (typeof value === "number") out[row.name] = value;
    }
    return out;
  } catch (err) {
    console.warn(`Meta insights failed for ${mediaId}:`, err);
    return null;
  }
}

function engagementRate(input: {
  views?: number | null;
  reach?: number | null;
  likes?: number | null;
  comments?: number | null;
  saves?: number | null;
  shares?: number | null;
}): number | null {
  const interactions = (input.likes ?? 0) + (input.comments ?? 0) + (input.saves ?? 0) + (input.shares ?? 0);
  const base = input.reach || input.views;
  if (!base) return null;
  return (interactions / base) * 100;
}

function guessHookType(caption: string | null | undefined): string | null {
  if (!caption) return null;
  const c = caption.toLowerCase();
  if (c.includes("?")) return "question";
  if (/\$|usd|dollar|pay/.test(c)) return "money_hook";
  if (/how to|step|guide/.test(c)) return "howto";
  if (/story|i |my /.test(c)) return "story";
  return "other";
}

function guessFormatTag(mediaType?: string, productType?: string): string | null {
  const t = (productType || mediaType || "").toUpperCase();
  if (t.includes("REEL")) return "reel";
  if (t.includes("CAROUSEL")) return "carousel";
  if (t.includes("VIDEO")) return "video";
  if (t.includes("IMAGE") || t.includes("PHOTO")) return "image";
  if (t.includes("STORY")) return "story";
  return mediaType?.toLowerCase() ?? null;
}

export async function syncRegionMetaContent(
  region: RegionRow,
): Promise<{ upserted: number; errors: string[] }> {
  return trackSync(
    "Meta",
    region.code,
    () => syncRegion(region),
    (result) => ({ records: result.upserted, incomplete: !!result.errors.length }),
  );
}

async function syncRegion(region: RegionRow) {
  const { accessToken, configured } = metaConfig();
  if (!configured) {
    return { upserted: 0, errors: ["META_ACCESS_TOKEN is not set"] };
  }

  const errors: string[] = [];
  let upserted = 0;

  if (region.metaIgAccountId) {
    try {
      const n = await syncIgAccount(region, region.metaIgAccountId, accessToken, errors);
      upserted += n;
    } catch (err) {
      errors.push(`IG ${region.code}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (region.metaFbPageId) {
    try {
      const n = await syncFbPage(region, region.metaFbPageId, accessToken);
      upserted += n;
    } catch (err) {
      errors.push(`FB ${region.code}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (region.metaAdAccountId) {
    try {
      await enrichWithAdInsights(region, region.metaAdAccountId, accessToken);
    } catch (err) {
      errors.push(`Ads ${region.code}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (!region.metaIgAccountId && !region.metaFbPageId) {
    errors.push(`${region.code}: no meta_ig_account_id or meta_fb_page_id configured`);
  }

  return { upserted, errors };
}

async function syncIgAccount(
  region: RegionRow,
  igUserId: string,
  token: string,
  errors: string[],
): Promise<number> {
  const list = await graphGet<{ data?: GraphMedia[] }>(`/${igUserId}/media`, token, {
    fields: "id,caption,media_type,media_product_type,permalink,timestamp,like_count,comments_count",
    limit: "25",
  });

  let count = 0;
  for (const media of list.data ?? []) {
    const result = await fetchMediaInsights(media.id, token, [
      "views",
      "reach",
      "saved",
      "shares",
      "total_interactions",
    ]);
    if (!result) errors.push(`IG ${region.code}: insights unavailable for ${media.id}`);
    const insights = result ?? {};
    const views = insights.views ?? null;
    const reach = insights.reach ?? null;
    const likes = media.like_count ?? null;
    const comments = media.comments_count ?? null;
    const saves = insights.saved ?? null;
    const shares = insights.shares ?? null;
    const rate = engagementRate({ views, reach, likes, comments, saves, shares });

    await upsertContentPost({
      regionId: region.id,
      platform: "instagram",
      externalId: media.id,
      permalink: media.permalink ?? null,
      caption: media.caption ?? null,
      mediaType: media.media_product_type || media.media_type || null,
      postedAt: media.timestamp ? new Date(media.timestamp) : null,
      views,
      reach,
      likes,
      comments,
      saves,
      shares,
      engagementRate: rate != null ? String(rate) : null,
      hookType: guessHookType(media.caption),
      formatTag: guessFormatTag(media.media_type, media.media_product_type),
      raw: media,
    });
    count++;
  }
  return count;
}

type FbPost = {
  id: string;
  message?: string;
  permalink_url?: string;
  created_time?: string;
  shares?: { count?: number };
  likes?: { summary?: { total_count?: number } };
  comments?: { summary?: { total_count?: number } };
};

async function syncFbPage(region: RegionRow, pageId: string, token: string): Promise<number> {
  const list = await graphGet<{ data?: FbPost[] }>(`/${pageId}/posts`, token, {
    fields: "id,message,permalink_url,created_time,shares,likes.summary(true),comments.summary(true)",
    limit: "25",
  });

  let count = 0;
  for (const media of list.data ?? []) {
    const likes =
      typeof media.likes?.summary?.total_count === "number" ? media.likes.summary.total_count : null;
    const comments =
      typeof media.comments?.summary?.total_count === "number" ? media.comments.summary.total_count : null;
    const shares = typeof media.shares?.count === "number" ? media.shares.count : null;
    const caption = media.message ?? null;
    const permalink = media.permalink_url ?? null;
    const postedAt = media.created_time ? new Date(media.created_time) : null;

    await upsertContentPost({
      regionId: region.id,
      platform: "facebook",
      externalId: media.id,
      permalink,
      caption,
      mediaType: "POST",
      postedAt,
      views: null,
      reach: null,
      likes,
      comments,
      saves: null,
      shares,
      engagementRate: engagementRate({ likes, comments, shares })?.toString() ?? null,
      hookType: guessHookType(caption),
      formatTag: "post",
      raw: media,
    });
    count++;
  }
  return count;
}

async function enrichWithAdInsights(region: RegionRow, adAccountId: string, token: string) {
  const account = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
  const data = await graphGet<{
    data?: {
      spend?: string;
      account_currency?: string;
      actions?: { action_type: string; value: string }[];
      campaign_name?: string;
    }[];
  }>(`/${account}/insights`, token, {
    fields: "spend,account_currency,actions,campaign_name",
    date_preset: "last_30d",
    level: "campaign",
    limit: "25",
  });

  // Store a summary row so the Content tab can show paid spend even without post-level join keys.
  const spend = (data.data ?? []).reduce((sum, row) => sum + Number(row.spend ?? 0), 0);
  if (!data.data?.length || !Number.isFinite(spend) || data.data.some((row) => row.spend == null)) return;
  const currency = data.data[0].account_currency ?? null;

  const results = (data.data ?? []).reduce((sum, row) => {
    const lead = row.actions?.find((a) => a.action_type === "lead" || a.action_type === "link_click");
    return sum + Number(lead?.value ?? 0);
  }, 0);

  await upsertContentPost({
    regionId: region.id,
    platform: "instagram",
    externalId: `ads_summary_${region.id}`,
    permalink: null,
    caption: "Meta Ads Insights · last 30 days (account rollup)",
    mediaType: "ADS_SUMMARY",
    postedAt: new Date(),
    views: null,
    reach: null,
    likes: null,
    comments: null,
    saves: null,
    shares: null,
    engagementRate: null,
    boosted: true,
    adSpendLocal: String(spend),
    adSpendCurrency: currency,
    adSpendUsd: currency === "USD" ? String(spend) : null,
    adResults: Number.isFinite(results) ? Math.round(results) : null,
    hookType: "paid",
    formatTag: "ads",
    raw: data,
  });
}

async function upsertContentPost(input: {
  regionId: string;
  platform: "instagram" | "facebook" | "tiktok" | "youtube";
  externalId: string;
  permalink: string | null;
  caption: string | null;
  mediaType: string | null;
  postedAt: Date | null;
  views: number | null;
  reach: number | null;
  likes: number | null;
  comments: number | null;
  saves: number | null;
  shares: number | null;
  engagementRate: string | null;
  boosted?: boolean;
  adSpendLocal?: string | null;
  adSpendCurrency?: string | null;
  adSpendUsd?: string | null;
  adResults?: number | null;
  hookType: string | null;
  formatTag: string | null;
  raw: unknown;
}) {
  const existing = await db.query.contentPosts.findFirst({
    where: and(
      eq(schema.contentPosts.externalId, input.externalId),
      eq(schema.contentPosts.platform, input.platform),
    ),
  });

  const values = {
    regionId: input.regionId,
    source: "meta" as const,
    platform: input.platform,
    externalId: input.externalId,
    permalink: input.permalink,
    caption: input.caption,
    mediaType: input.mediaType,
    postedAt: input.postedAt,
    views: input.views,
    reach: input.reach,
    likes: input.likes,
    comments: input.comments,
    saves: input.saves,
    shares: input.shares,
    engagementRate: input.engagementRate,
    boosted: input.boosted ?? false,
    adSpendLocal: input.adSpendLocal ?? null,
    adSpendCurrency: input.adSpendCurrency ?? null,
    adSpendUsd: input.adSpendUsd ?? null,
    adResults: input.adResults ?? null,
    hookType: input.hookType,
    formatTag: input.formatTag,
    raw: input.raw as Record<string, unknown>,
    syncedAt: new Date(),
  };

  if (existing) {
    await db.update(schema.contentPosts).set(values).where(eq(schema.contentPosts.id, existing.id));
  } else {
    await db
      .insert(schema.contentPosts)
      .values({ id: `meta:${input.platform}:${input.externalId}`, ...values })
      .onConflictDoUpdate({ target: schema.contentPosts.id, set: values });
  }
  if (input.mediaType !== "ADS_SUMMARY") {
    const { views, reach, likes, comments, saves, shares } = input;
    await snapshot("Meta", `${input.platform}:${input.externalId}`, {
      views,
      reach,
      likes,
      comments,
      saves,
      shares,
    });
  }
}
