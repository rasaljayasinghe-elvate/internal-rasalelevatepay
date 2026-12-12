// Dub API — clicks / leads for creator tracking links.
// Docs: https://dub.co/docs/api-reference/introduction

import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

const DUB_API = "https://api.dub.co";

export function dubConfig() {
  const apiKey = process.env.DUB_API_KEY?.trim() || "";
  const workspaceId = process.env.DUB_WORKSPACE_ID?.trim() || "";
  return {
    apiKey,
    workspaceId,
    configured: apiKey !== "",
  };
}

export function dubSetupBannerVars(): string[] {
  return ["DUB_API_KEY", "DUB_WORKSPACE_ID (optional, scopes the sync)"];
}

type DubLinkStats = {
  clicks: number;
  leads: number;
  sales?: number;
};

async function dubGet<T>(path: string, apiKey: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${DUB_API}${path}`);
  for (const [k, v] of Object.entries(params)) {
    if (v) url.searchParams.set(k, v);
  }
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Dub API ${res.status}: ${await res.text()}`);
  }
  return (await res.json()) as T;
}

export async function fetchDubLinkStats(linkId: string): Promise<DubLinkStats> {
  const { apiKey, configured } = dubConfig();
  if (!configured) throw new Error("DUB_API_KEY is not set");

  // Prefer analytics endpoint; fall back to link object counters.
  try {
    const analytics = await dubGet<{ clicks?: number; leads?: number; sales?: number }>(
      "/analytics",
      apiKey,
      { linkId, event: "composite", groupBy: "timeseries" },
    );
    // Some Dub responses are arrays of timeseries points.
    if (Array.isArray(analytics)) {
      const clicks = analytics.reduce((s, p) => s + Number((p as { clicks?: number }).clicks ?? 0), 0);
      const leads = analytics.reduce((s, p) => s + Number((p as { leads?: number }).leads ?? 0), 0);
      return { clicks, leads };
    }
    return {
      clicks: Number(analytics.clicks ?? 0),
      leads: Number(analytics.leads ?? 0),
      sales: analytics.sales != null ? Number(analytics.sales) : undefined,
    };
  } catch {
    const link = await dubGet<{ clicks?: number; leads?: number }>(`/links/${linkId}`, apiKey);
    return {
      clicks: Number(link.clicks ?? 0),
      leads: Number(link.leads ?? 0),
    };
  }
}

export async function syncDubAttribution(): Promise<{ updated: number; errors: string[] }> {
  const { configured } = dubConfig();
  if (!configured) {
    return { updated: 0, errors: ["DUB_API_KEY is not set"] };
  }

  const errors: string[] = [];
  let updated = 0;

  const creators = await db.select().from(schema.creators);
  for (const creator of creators) {
    if (!creator.dubLinkId) continue;
    try {
      const stats = await fetchDubLinkStats(creator.dubLinkId);
      const bookings = await db
        .select()
        .from(schema.campaignCreators)
        .where(eq(schema.campaignCreators.creatorId, creator.id));
      for (const booking of bookings) {
        await db
          .update(schema.campaignCreators)
          .set({
            clicks: stats.clicks,
            // Only fill signups from Dub leads when the booking has none typed in yet.
            signups: booking.signups ?? (stats.leads > 0 ? stats.leads : booking.signups),
          })
          .where(eq(schema.campaignCreators.id, booking.id));
        updated++;
      }
    } catch (err) {
      errors.push(`${creator.name}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return { updated, errors };
}

export type FunnelRow = {
  bookingId: string;
  creatorId: string;
  creatorName: string;
  campaignId: string;
  campaignName: string;
  regionId: string | null;
  regionCode: string | null;
  spendUsd: number | null;
  clicks: number | null;
  signups: number | null;
  kycCompletions: number | null;
  firstDeposits: number | null;
  depositedVolumeUsd: number | null;
  cpaUsd: number | null;
  costPerFundedUsd: number | null;
  roi: number | null;
};

export async function loadAttributionFunnel(regionId?: string | null): Promise<FunnelRow[]> {
  const campaigns = await db.query.campaigns.findMany({
    with: {
      region: true,
      bookings: {
        with: { creator: true },
      },
    },
  });

  const rows: FunnelRow[] = [];
  for (const campaign of campaigns) {
    if (regionId && campaign.regionId !== regionId) continue;
    for (const booking of campaign.bookings) {
      if (booking.status === "dropped") continue;
      const spendUsd = booking.agreedUsd != null ? Number(booking.agreedUsd) : null;
      const signups = booking.signups;
      const funded = booking.firstDeposits;
      const deposited = booking.depositedVolumeUsd != null ? Number(booking.depositedVolumeUsd) : null;
      const cpaUsd = spendUsd != null && signups ? spendUsd / signups : null;
      const costPerFundedUsd = spendUsd != null && funded ? spendUsd / funded : null;
      const roi =
        spendUsd != null && spendUsd > 0 && deposited != null ? (deposited - spendUsd) / spendUsd : null;

      rows.push({
        bookingId: booking.id,
        creatorId: booking.creatorId,
        creatorName: booking.creator?.name ?? booking.creatorId,
        campaignId: campaign.id,
        campaignName: campaign.name,
        regionId: campaign.regionId,
        regionCode: campaign.region?.code ?? null,
        spendUsd: Number.isFinite(spendUsd as number) ? spendUsd : null,
        clicks: booking.clicks,
        signups,
        kycCompletions: booking.kycCompletions,
        firstDeposits: funded,
        depositedVolumeUsd: Number.isFinite(deposited as number) ? deposited : null,
        cpaUsd,
        costPerFundedUsd,
        roi,
      });
    }
  }

  return rows.sort((a, b) => (b.spendUsd ?? 0) - (a.spendUsd ?? 0));
}
