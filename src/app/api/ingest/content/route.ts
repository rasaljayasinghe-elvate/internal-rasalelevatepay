import { randomUUID } from "crypto";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { authorizeIngest } from "@/lib/ingest-auth";
import { DEFAULT_REGION_ID } from "@/lib/regions";

const PLATFORMS = schema.socialPlatformEnum.enumValues;
const SOURCES = schema.contentSourceEnum.enumValues;

const postSchema = z.object({
  regionCode: z.string().optional(),
  regionId: z.string().optional(),
  platform: z.enum(PLATFORMS),
  externalId: z.string().optional(),
  postUrl: z.string().optional(),
  permalink: z.string().optional(),
  handle: z.string().optional(),
  caption: z.string().optional(),
  publishedAt: z.string().optional(),
  views: z.number().int().nonnegative().optional().nullable(),
  likes: z.number().int().nonnegative().optional().nullable(),
  comments: z.number().int().nonnegative().optional().nullable(),
  shares: z.number().int().nonnegative().optional().nullable(),
  saves: z.number().int().nonnegative().optional().nullable(),
  reach: z.number().int().nonnegative().optional().nullable(),
  impressions: z.number().int().nonnegative().optional().nullable(),
  source: z.enum(SOURCES).optional().default("apify"),
  creatorId: z.string().optional(),
  campaignId: z.string().optional(),
  mediaType: z.string().optional(),
  hookType: z.string().optional(),
  formatTag: z.string().optional(),
  engagementRate: z.union([z.string(), z.number()]).optional().nullable(),
});

const bodySchema = z.object({
  posts: z.array(postSchema).min(1),
});

/**
 * Daily Apify / sync ingest for brand + creator content performance.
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
      { error: "Provide posts[] with platform and externalId or postUrl.", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const regions = await db.select().from(schema.regions);
  let upserted = 0;
  const regionCodes = new Set<string>();

  for (const post of parsed.data.posts) {
    const permalink = (post.postUrl || post.permalink || "").trim() || null;
    const externalId = (post.externalId || "").trim() || null;
    if (!externalId && !permalink) continue;

    const region =
      regions.find((r) => r.id === post.regionId) ??
      regions.find((r) => r.code === post.regionCode?.toUpperCase()) ??
      regions.find((r) => r.id === DEFAULT_REGION_ID) ??
      null;

    if (region?.code) regionCodes.add(region.code);

    const existing = await findExistingPost(post.platform, externalId, permalink);

    const reach = post.reach ?? post.impressions ?? null;
    const engagementRate =
      post.engagementRate == null ? null : String(post.engagementRate);

    const rawPayload: Record<string, unknown> = {
      ingest: {
        handle: post.handle ?? null,
        impressions: post.impressions ?? null,
        creatorId: post.creatorId ?? null,
        campaignId: post.campaignId ?? null,
      },
    };

    const values = {
      regionId: region?.id ?? null,
      source: post.source ?? ("apify" as const),
      platform: post.platform,
      externalId,
      permalink,
      caption: post.caption ?? null,
      mediaType: post.mediaType ?? null,
      postedAt: parseDate(post.publishedAt),
      views: post.views ?? null,
      reach,
      likes: post.likes ?? null,
      comments: post.comments ?? null,
      saves: post.saves ?? null,
      shares: post.shares ?? null,
      engagementRate,
      hookType: post.hookType ?? null,
      formatTag: post.formatTag ?? null,
      raw: existing?.raw && typeof existing.raw === "object"
        ? { ...(existing.raw as Record<string, unknown>), ...rawPayload }
        : rawPayload,
      syncedAt: new Date(),
    };

    if (existing) {
      await db.update(schema.contentPosts).set(values).where(eq(schema.contentPosts.id, existing.id));
    } else {
      await db.insert(schema.contentPosts).values({ id: randomUUID(), ...values });
    }
    upserted++;
  }

  return NextResponse.json({
    ok: true,
    upserted,
    regionCodes: [...regionCodes].sort(),
  });
}

function parseDate(value?: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

async function findExistingPost(
  platform: (typeof PLATFORMS)[number],
  externalId: string | null,
  permalink: string | null,
) {
  if (externalId) {
    const byExternal = await db.query.contentPosts.findFirst({
      where: and(
        eq(schema.contentPosts.externalId, externalId),
        eq(schema.contentPosts.platform, platform),
      ),
    });
    if (byExternal) return byExternal;
  }
  if (permalink) {
    return db.query.contentPosts.findFirst({
      where: and(
        eq(schema.contentPosts.permalink, permalink),
        eq(schema.contentPosts.platform, platform),
      ),
    });
  }
  return undefined;
}
