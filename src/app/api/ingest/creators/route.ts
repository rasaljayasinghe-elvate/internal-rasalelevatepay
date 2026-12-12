import { randomUUID } from "crypto";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { authorizeIngest } from "@/lib/ingest-auth";
import { DEFAULT_REGION_ID } from "@/lib/regions";

const PLATFORMS = schema.socialPlatformEnum.enumValues;
const DECISIONS = schema.creatorDecisionEnum.enumValues;
const CAMPAIGN_STATUSES = schema.campaignStatusEnum.enumValues;
const FITS = schema.platformFitEnum.enumValues;
const BOOKING_STATUSES = schema.bookingStatusEnum.enumValues;

const DEAL_RATE_LABEL = "Ingest deal";

const creatorSchema = z.object({
  id: z.string().optional(),
  handle: z.string().optional(),
  name: z.string().optional(),
  platform: z.enum(PLATFORMS).optional(),
  regionCode: z.string().optional(),
  regionId: z.string().optional(),
  followers: z.number().int().nonnegative().optional().nullable(),
  status: z.string().optional(),
  decision: z.enum(DECISIONS).optional(),
  dealAmountLocal: z.union([z.string(), z.number()]).optional().nullable(),
  dealCurrency: z.string().optional(),
  dealAmountUsd: z.union([z.string(), z.number()]).optional().nullable(),
  notes: z.string().optional().nullable(),
  dubLink: z.string().optional(),
  dubLinkId: z.string().optional().nullable(),
  dubShortUrl: z.string().optional().nullable(),
  creatorCode: z.string().optional().nullable(),
  targetRegionAudiencePct: z.union([z.string(), z.number()]).optional().nullable(),
  profileUrl: z.string().optional().nullable(),
  avgViews: z.number().int().nonnegative().optional().nullable(),
  engagementPct: z.union([z.string(), z.number()]).optional().nullable(),
  fit: z.enum(FITS).optional(),
});

const campaignSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  regionCode: z.string().optional(),
  regionId: z.string().optional(),
  status: z.enum(CAMPAIGN_STATUSES).optional(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  dubLinkId: z.string().optional().nullable(),
  dubShortUrl: z.string().optional().nullable(),
  metricoolBlogId: z.string().optional().nullable(),
  // Optional booking / spend metrics for a linked creator
  creatorId: z.string().optional(),
  creatorHandle: z.string().optional(),
  creatorPlatform: z.enum(PLATFORMS).optional(),
  agreedLocal: z.union([z.string(), z.number()]).optional().nullable(),
  currency: z.string().optional(),
  agreedUsd: z.union([z.string(), z.number()]).optional().nullable(),
  clicks: z.number().int().nonnegative().optional().nullable(),
  signups: z.number().int().nonnegative().optional().nullable(),
  kycCompletions: z.number().int().nonnegative().optional().nullable(),
  firstDeposits: z.number().int().nonnegative().optional().nullable(),
  depositedVolumeUsd: z.union([z.string(), z.number()]).optional().nullable(),
  bookingStatus: z.enum(BOOKING_STATUSES).optional(),
});

const bodySchema = z
  .object({
    creators: z.array(creatorSchema).optional(),
    campaigns: z.array(campaignSchema).optional(),
  })
  .refine((b) => (b.creators?.length ?? 0) + (b.campaigns?.length ?? 0) > 0, {
    message: "Provide creators[] and/or campaigns[].",
  });

/**
 * Notion / Sheets sync for creators and campaign spend/metrics.
 * Secure with header: Authorization: Bearer $INGEST_API_KEY
 * or x-api-key: $INGEST_API_KEY
 */
export async function POST(req: Request) {
  if (!authorizeIngest(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide creators[] and/or campaigns[].", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const regions = await db.select().from(schema.regions);
  let creatorsUpserted = 0;
  let campaignsUpserted = 0;

  for (const row of parsed.data.creators ?? []) {
    const region =
      regions.find((r) => r.id === row.regionId) ??
      regions.find((r) => r.code === row.regionCode?.toUpperCase()) ??
      regions.find((r) => r.id === DEFAULT_REGION_ID) ??
      null;

    const handle = normalizeHandle(row.handle);
    const platform = row.platform;
    const decision = resolveDecision(row.decision, row.status);

    let creatorId: string | null = null;
    let existingCreator: typeof schema.creators.$inferSelect | undefined;

    if (row.id) {
      existingCreator = await db.query.creators.findFirst({
        where: eq(schema.creators.id, row.id),
      });
      if (existingCreator) creatorId = existingCreator.id;
    }

    if (!creatorId && handle && platform) {
      const platformRow = await db.query.creatorPlatforms.findFirst({
        where: and(
          eq(schema.creatorPlatforms.platform, platform),
          eq(schema.creatorPlatforms.handle, handle),
        ),
      });
      if (platformRow) {
        creatorId = platformRow.creatorId;
        existingCreator = await db.query.creators.findFirst({
          where: eq(schema.creators.id, platformRow.creatorId),
        });
      }
    }

    const name = (row.name || handle || existingCreator?.name || "").trim();
    if (!name) continue;

    const creatorFields = {
      name,
      regionId: region?.id ?? existingCreator?.regionId ?? null,
      decision,
      notes: row.notes === undefined ? (existingCreator?.notes ?? null) : row.notes,
      targetRegionAudiencePct:
        row.targetRegionAudiencePct == null
          ? (existingCreator?.targetRegionAudiencePct ?? null)
          : String(row.targetRegionAudiencePct),
      dubLinkId: row.dubLinkId ?? existingCreator?.dubLinkId ?? null,
      dubShortUrl:
        row.dubShortUrl ?? row.dubLink ?? existingCreator?.dubShortUrl ?? null,
      creatorCode: row.creatorCode ?? existingCreator?.creatorCode ?? handle ?? null,
    };

    if (existingCreator && creatorId) {
      await db
        .update(schema.creators)
        .set(creatorFields)
        .where(eq(schema.creators.id, creatorId));
    } else {
      creatorId = row.id?.trim() || randomUUID();
      await db.insert(schema.creators).values({ id: creatorId, ...creatorFields });
    }

    if (platform && creatorId) {
      await upsertCreatorPlatform(creatorId, {
        platform,
        handle,
        profileUrl: row.profileUrl ?? null,
        followers: row.followers ?? null,
        avgViews: row.avgViews ?? null,
        engagementPct:
          row.engagementPct == null ? null : String(row.engagementPct),
        fit: row.fit ?? "unverified",
      });
    }

    if (
      creatorId &&
      (row.dealAmountLocal != null || row.dealAmountUsd != null)
    ) {
      await upsertDealRate(creatorId, {
        amountLocal: row.dealAmountLocal == null ? null : String(row.dealAmountLocal),
        currency: row.dealCurrency ?? "LKR",
        amountUsd: row.dealAmountUsd == null ? null : String(row.dealAmountUsd),
      });
    }

    creatorsUpserted++;
  }

  for (const row of parsed.data.campaigns ?? []) {
    const region =
      regions.find((r) => r.id === row.regionId) ??
      regions.find((r) => r.code === row.regionCode?.toUpperCase()) ??
      regions.find((r) => r.id === DEFAULT_REGION_ID) ??
      null;

    let existing =
      row.id
        ? await db.query.campaigns.findFirst({ where: eq(schema.campaigns.id, row.id) })
        : undefined;

    if (!existing && row.name && region) {
      const candidates = await db
        .select()
        .from(schema.campaigns)
        .where(and(eq(schema.campaigns.name, row.name), eq(schema.campaigns.regionId, region.id)));
      existing = candidates[0];
    }

    const name = (row.name || existing?.name || "").trim();
    if (!name) continue;

    const campaignFields = {
      name,
      regionId: region?.id ?? existing?.regionId ?? null,
      status: row.status ?? existing?.status ?? ("planning" as const),
      startDate: row.startDate === undefined ? (existing?.startDate ?? null) : row.startDate,
      endDate: row.endDate === undefined ? (existing?.endDate ?? null) : row.endDate,
      notes: row.notes === undefined ? (existing?.notes ?? null) : row.notes,
      metricoolBlogId:
        row.metricoolBlogId === undefined
          ? (existing?.metricoolBlogId ?? null)
          : row.metricoolBlogId,
      dubLinkId: row.dubLinkId === undefined ? (existing?.dubLinkId ?? null) : row.dubLinkId,
      dubShortUrl:
        row.dubShortUrl === undefined ? (existing?.dubShortUrl ?? null) : row.dubShortUrl,
    };

    let campaignId = existing?.id;
    if (existing) {
      await db
        .update(schema.campaigns)
        .set(campaignFields)
        .where(eq(schema.campaigns.id, existing.id));
    } else {
      campaignId = row.id?.trim() || randomUUID();
      await db.insert(schema.campaigns).values({ id: campaignId, ...campaignFields });
    }

    const linkedCreatorId = await resolveCreatorId(
      row.creatorId,
      row.creatorHandle,
      row.creatorPlatform,
    );

    if (
      campaignId &&
      linkedCreatorId &&
      hasBookingMetrics(row)
    ) {
      await upsertCampaignBooking(campaignId, linkedCreatorId, {
        agreedLocal: row.agreedLocal == null ? null : String(row.agreedLocal),
        currency: row.currency ?? "LKR",
        agreedUsd: row.agreedUsd == null ? null : String(row.agreedUsd),
        clicks: row.clicks ?? null,
        signups: row.signups ?? null,
        kycCompletions: row.kycCompletions ?? null,
        firstDeposits: row.firstDeposits ?? null,
        depositedVolumeUsd:
          row.depositedVolumeUsd == null ? null : String(row.depositedVolumeUsd),
        status: row.bookingStatus ?? "quoted",
      });
    }

    campaignsUpserted++;
  }

  return NextResponse.json({
    ok: true,
    creatorsUpserted,
    campaignsUpserted,
  });
}

function normalizeHandle(raw?: string | null): string | null {
  if (!raw) return null;
  const h = raw.replace(/^@/, "").trim().toLowerCase();
  return h || null;
}

function resolveDecision(
  decision?: (typeof DECISIONS)[number],
  status?: string,
): (typeof DECISIONS)[number] {
  if (decision && (DECISIONS as readonly string[]).includes(decision)) return decision;
  const normalized = (status || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if ((DECISIONS as readonly string[]).includes(normalized)) {
    return normalized as (typeof DECISIONS)[number];
  }
  const aliases: Record<string, (typeof DECISIONS)[number]> = {
    buy: "buy_now",
    approved: "buy_now",
    live: "buy_now",
    testing: "test",
    pause: "hold",
    paused: "hold",
    skip: "skipped",
  };
  return aliases[normalized] ?? "hold";
}

async function upsertCreatorPlatform(
  creatorId: string,
  input: {
    platform: (typeof PLATFORMS)[number];
    handle: string | null;
    profileUrl: string | null;
    followers: number | null;
    avgViews: number | null;
    engagementPct: string | null;
    fit: (typeof FITS)[number];
  },
) {
  let existing = input.handle
    ? await db.query.creatorPlatforms.findFirst({
        where: and(
          eq(schema.creatorPlatforms.creatorId, creatorId),
          eq(schema.creatorPlatforms.platform, input.platform),
          eq(schema.creatorPlatforms.handle, input.handle),
        ),
      })
    : undefined;

  if (!existing) {
    existing = await db.query.creatorPlatforms.findFirst({
      where: and(
        eq(schema.creatorPlatforms.creatorId, creatorId),
        eq(schema.creatorPlatforms.platform, input.platform),
      ),
    });
  }

  const fields = {
    platform: input.platform,
    handle: input.handle,
    profileUrl: input.profileUrl,
    followers: input.followers,
    avgViews: input.avgViews,
    engagementPct: input.engagementPct,
    fit: input.fit,
  };

  if (existing) {
    await db
      .update(schema.creatorPlatforms)
      .set(fields)
      .where(eq(schema.creatorPlatforms.id, existing.id));
  } else {
    await db.insert(schema.creatorPlatforms).values({
      id: randomUUID(),
      creatorId,
      ...fields,
    });
  }
}

async function upsertDealRate(
  creatorId: string,
  input: { amountLocal: string | null; currency: string; amountUsd: string | null },
) {
  const existing = await db.query.creatorRates.findFirst({
    where: and(
      eq(schema.creatorRates.creatorId, creatorId),
      eq(schema.creatorRates.label, DEAL_RATE_LABEL),
    ),
  });

  const fields = {
    label: DEAL_RATE_LABEL,
    amountLocal: input.amountLocal,
    currency: input.currency,
    amountUsd: input.amountUsd,
    includes: "Synced via /api/ingest/creators",
  };

  if (existing) {
    await db
      .update(schema.creatorRates)
      .set(fields)
      .where(eq(schema.creatorRates.id, existing.id));
  } else {
    await db.insert(schema.creatorRates).values({
      id: randomUUID(),
      creatorId,
      ...fields,
    });
  }
}

async function resolveCreatorId(
  creatorId?: string,
  handle?: string,
  platform?: (typeof PLATFORMS)[number],
): Promise<string | null> {
  if (creatorId) {
    const byId = await db.query.creators.findFirst({
      where: eq(schema.creators.id, creatorId),
    });
    if (byId) return byId.id;
  }
  const normalized = normalizeHandle(handle);
  if (normalized && platform) {
    const platformRow = await db.query.creatorPlatforms.findFirst({
      where: and(
        eq(schema.creatorPlatforms.handle, normalized),
        eq(schema.creatorPlatforms.platform, platform),
      ),
    });
    if (platformRow) return platformRow.creatorId;
  }
  return null;
}

function hasBookingMetrics(row: z.infer<typeof campaignSchema>): boolean {
  return (
    row.agreedLocal != null ||
    row.agreedUsd != null ||
    row.clicks != null ||
    row.signups != null ||
    row.kycCompletions != null ||
    row.firstDeposits != null ||
    row.depositedVolumeUsd != null ||
    row.bookingStatus != null
  );
}

async function upsertCampaignBooking(
  campaignId: string,
  creatorId: string,
  input: {
    agreedLocal: string | null;
    currency: string;
    agreedUsd: string | null;
    clicks: number | null;
    signups: number | null;
    kycCompletions: number | null;
    firstDeposits: number | null;
    depositedVolumeUsd: string | null;
    status: (typeof BOOKING_STATUSES)[number];
  },
) {
  const existing = await db.query.campaignCreators.findFirst({
    where: and(
      eq(schema.campaignCreators.campaignId, campaignId),
      eq(schema.campaignCreators.creatorId, creatorId),
    ),
  });

  const fields = {
    agreedLocal: input.agreedLocal,
    currency: input.currency,
    agreedUsd: input.agreedUsd,
    clicks: input.clicks,
    signups: input.signups,
    kycCompletions: input.kycCompletions,
    firstDeposits: input.firstDeposits,
    depositedVolumeUsd: input.depositedVolumeUsd,
    status: input.status,
  };

  if (existing) {
    await db
      .update(schema.campaignCreators)
      .set(fields)
      .where(eq(schema.campaignCreators.id, existing.id));
  } else {
    await db.insert(schema.campaignCreators).values({
      id: randomUUID(),
      campaignId,
      creatorId,
      ...fields,
    });
  }
}
