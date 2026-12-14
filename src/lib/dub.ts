// Dub API — clicks / leads for creator tracking links.
// Docs: https://dub.co/docs/api-reference/introduction

import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { reportingBooking } from "./campaigns";
import { snapshot, trackSync } from "./history";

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
  clicks: number | null;
  leads: number | null;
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

  // Analytics defaults to a rolling window. Only link counters are lifetime.
  const link = await dubGet<DubLinkStats>(`/links/${encodeURIComponent(linkId)}`, apiKey, {
    workspaceId: dubConfig().workspaceId,
  });
  const valid = (n: unknown) => (typeof n === "number" && Number.isSafeInteger(n) && n >= 0 ? n : null);
  return { clicks: valid(link.clicks), leads: valid(link.leads) };
}

export async function syncDubAttribution(): Promise<{ updated: number; errors: string[] }> {
  const { updated, errors } = await trackSync("Dub", "All links", syncLinks, (result) => ({
    records: result.recorded,
    incomplete: result.errors.length > 0,
  }));
  return { updated, errors };
}

export function uniqueBooking<T extends { status: string; isSample: boolean }>(owners: number, rows: T[]) {
  // Even a dropped or previous booking can have generated historical clicks.
  return owners === 1 && rows.length === 1 && !rows[0].isSample && rows[0].status !== "dropped"
    ? rows[0]
    : null;
}

async function syncLinks() {
  const { configured } = dubConfig();
  if (!configured) {
    return { updated: 0, recorded: 0, errors: ["DUB_API_KEY is not set"] };
  }

  const errors: string[] = [];
  let updated = 0;

  let recorded = 0;
  const creators = await db.select({ link: schema.creators.dubLinkId }).from(schema.creators);
  const links = new Set(creators.map((c) => c.link?.trim()).filter(Boolean));
  if (!links.size) errors.push("No creator links configured.");
  for (const link of links) {
    if (!link) continue;
    try {
      const stats = await fetchDubLinkStats(link);
      await snapshot("Dub", link, stats);
      if (stats.clicks != null || stats.leads != null) recorded++;
      if (stats.clicks == null) {
        errors.push(`${link}: missing click counter`);
        continue;
      }
      updated += await db.transaction(async (tx) => {
        // Recheck after the network request. Serialize with ownership edits.
        await tx.execute(sql`lock table creators, campaign_creators in share row exclusive mode`);
        const owners = await tx
          .select({ id: schema.creators.id })
          .from(schema.creators)
          .where(sql`trim(${schema.creators.dubLinkId}) = ${link}`);
        if (owners.length !== 1) return 0;
        const bookings = await tx
          .select()
          .from(schema.campaignCreators)
          .where(eq(schema.campaignCreators.creatorId, owners[0].id));
        const booking = uniqueBooking(owners.length, bookings);
        if (!booking) return 0;
        await tx
          .update(schema.campaignCreators)
          .set({ dubClicks: stats.clicks })
          .where(eq(schema.campaignCreators.id, booking.id));
        return 1;
      });
    } catch (err) {
      errors.push(`${link}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return { updated, recorded, errors };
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
    if (regionId && regionId !== "all" && (campaign.regionId ?? "unassigned") !== regionId) continue;
    for (const raw of campaign.bookings) {
      if (raw.status === "dropped" || raw.isSample) continue;
      const booking = reportingBooking(raw);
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
