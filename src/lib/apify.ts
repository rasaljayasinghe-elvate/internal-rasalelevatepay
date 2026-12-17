// Apify-backed creator discovery. Human review required before outreach.
// Uses the Apify REST API with APIFY_TOKEN — no auto-spend / auto-DM.

import { createHash, randomUUID } from "crypto";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { RegionRow } from "@/lib/regions";
import { trackSync } from "./history";

const APIFY_API = "https://api.apify.com/v2";

export const DISCOVERY_NICHES = [
  "freelancer",
  "remote work",
  "USD income",
  "Upwork",
  "Fiverr",
  "software developer",
  "digital nomad",
];

export function apifyConfig() {
  const token = process.env.APIFY_TOKEN?.trim() || "";
  return { token, configured: token !== "" };
}

export function apifySetupBannerVars(): string[] {
  return [
    "APIFY_TOKEN",
    "Optional actor overrides: APIFY_IG_ACTOR, APIFY_TT_ACTOR, APIFY_YT_ACTOR",
  ];
}

type DiscoveredProfile = {
  platform: "instagram" | "tiktok" | "youtube";
  handle: string;
  profileUrl?: string;
  displayName?: string;
  bio?: string;
  language?: string;
  followers?: number;
  medianViews12?: number;
  engagementRate?: number;
  audienceGeo?: { country: string; pct: number }[];
  nicheKeywords?: string[];
  raw?: unknown;
};

function actorFor(platform: "instagram" | "tiktok" | "youtube"): string {
  if (platform === "instagram") {
    return process.env.APIFY_IG_ACTOR?.trim() || "apify/instagram-profile-scraper";
  }
  if (platform === "tiktok") {
    return process.env.APIFY_TT_ACTOR?.trim() || "clockworks/tiktok-scraper";
  }
  return process.env.APIFY_YT_ACTOR?.trim() || "streamers/youtube-scraper";
}

async function runActor<T>(actorId: string, input: Record<string, unknown>, token: string): Promise<T[]> {
  const url = `${APIFY_API}/acts/${encodeURIComponent(actorId)}/run-sync-get-dataset-items?token=${encodeURIComponent(token)}&timeout=120`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Apify ${actorId} ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  return Array.isArray(data) ? (data as T[]) : [];
}

function median(values: number[]): number | null {
  const nums = values.filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  if (nums.length === 0) return null;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 === 0 ? (nums[mid - 1] + nums[mid]) / 2 : nums[mid];
}

function normalizeHandle(raw: string): string {
  return raw.replace(/^@/, "").trim().toLowerCase();
}

function candidateId(platform: string, handle: string, regionId: string): string {
  const digest = createHash("sha1").update(`${regionId}:${platform}:${handle}`).digest("hex").slice(0, 16);
  return `cand_${digest}`;
}

function mapInstagramItem(item: Record<string, unknown>, niches: string[]): DiscoveredProfile | null {
  const handle = normalizeHandle(String(item.username ?? item.handle ?? ""));
  if (!handle) return null;
  const latest = Array.isArray(item.latestPosts) ? (item.latestPosts as Record<string, unknown>[]) : [];
  const views = latest
    .slice(0, 12)
    .map((p) => Number(p.videoViewCount ?? p.videoPlayCount ?? p.likesCount ?? 0));
  const followers = Number(item.followersCount ?? item.followers ?? 0) || undefined;
  const eng =
    followers && latest.length
      ? (latest.reduce((s, p) => s + Number(p.likesCount ?? 0) + Number(p.commentsCount ?? 0), 0) /
          latest.length /
          followers) *
        100
      : undefined;
  return {
    platform: "instagram",
    handle,
    profileUrl: String(item.url ?? `https://instagram.com/${handle}`),
    displayName: item.fullName ? String(item.fullName) : undefined,
    bio: item.biography ? String(item.biography) : undefined,
    followers,
    medianViews12: median(views) ?? undefined,
    engagementRate: eng,
    nicheKeywords: niches,
    raw: item,
  };
}

function mapTikTokItem(item: Record<string, unknown>, niches: string[]): DiscoveredProfile | null {
  const author = (item.authorMeta as Record<string, unknown> | undefined) ?? item;
  const handle = normalizeHandle(String(author.name ?? author.uniqueId ?? item.author ?? ""));
  if (!handle) return null;
  const followers = Number(author.fans ?? author.followerCount ?? 0) || undefined;
  const play = Number(item.playCount ?? item.views ?? 0) || undefined;
  return {
    platform: "tiktok",
    handle,
    profileUrl: String(author.profileUrl ?? `https://www.tiktok.com/@${handle}`),
    displayName: author.nickName ? String(author.nickName) : undefined,
    bio: author.signature ? String(author.signature) : undefined,
    followers,
    medianViews12: play,
    engagementRate: undefined,
    nicheKeywords: niches,
    raw: item,
  };
}

function mapYouTubeItem(item: Record<string, unknown>, niches: string[]): DiscoveredProfile | null {
  const handle = normalizeHandle(
    String(item.channelName ?? item.channelUsername ?? item.name ?? "").replace(/\s+/g, ""),
  );
  if (!handle) return null;
  return {
    platform: "youtube",
    handle,
    profileUrl: String(item.channelUrl ?? item.url ?? ""),
    displayName: item.channelName ? String(item.channelName) : undefined,
    bio: item.description ? String(item.description) : undefined,
    followers: Number(item.numberOfSubscribers ?? item.subscriberCount ?? 0) || undefined,
    medianViews12: Number(item.viewCount ?? item.views ?? 0) || undefined,
    nicheKeywords: niches,
    raw: item,
  };
}

/**
 * Discover creators for a region. When Apify credentials or actors fail,
 * returns a clear error — never invents fake profiles.
 */
export async function discoverCreatorsForRegion(input: {
  region: RegionRow;
  platforms?: Array<"instagram" | "tiktok" | "youtube">;
  niches?: string[];
  handles?: string[];
}): Promise<{ upserted: number; errors: string[]; runIds: string[] }> {
  return trackSync(
    "Apify",
    input.region.code,
    () => runDiscovery(input),
    (result) => ({
      records: result.upserted,
      incomplete: result.errors.length > 0,
    }),
  );
}

async function runDiscovery(input: {
  region: RegionRow;
  platforms?: Array<"instagram" | "tiktok" | "youtube">;
  niches?: string[];
  handles?: string[];
}): Promise<{ upserted: number; errors: string[]; runIds: string[] }> {
  const { token, configured } = apifyConfig();
  if (!configured) {
    return { upserted: 0, errors: ["APIFY_TOKEN is not set"], runIds: [] };
  }

  const niches = input.niches?.length ? input.niches : DISCOVERY_NICHES;
  const platforms = input.platforms?.length ? input.platforms : (["instagram", "tiktok", "youtube"] as const);
  const languages = input.region.language.split(",").map((l) => l.trim());
  const errors: string[] = [];
  const runIds: string[] = [];
  let upserted = 0;

  const seedHandles = input.handles?.map(normalizeHandle).filter(Boolean) ?? [];

  for (const platform of platforms) {
    try {
      const actorId = actorFor(platform);
      runIds.push(actorId);
      let items: Record<string, unknown>[] = [];

      if (platform === "instagram") {
        const usernames =
          seedHandles.length > 0
            ? seedHandles
            : niches.slice(0, 3).map((n) => n.replace(/\s+/g, ""));
        // Profile scraper expects usernames; search-style discovery uses provided handles or niche stubs.
        items = await runActor(actorId, {
          usernames: usernames.slice(0, 10),
          resultsLimit: 10,
        }, token);
      } else if (platform === "tiktok") {
        items = await runActor(
          actorId,
          {
            searchQueries: niches.slice(0, 5).map((n) => `${n} ${input.region.name}`),
            resultsPerPage: 10,
          },
          token,
        );
      } else {
        items = await runActor(
          actorId,
          {
            searchQueries: niches.slice(0, 5).map((n) => `${n} ${languages[0] ?? "en"}`),
            maxResults: 10,
          },
          token,
        );
      }

      for (const item of items) {
        const mapped =
          platform === "instagram"
            ? mapInstagramItem(item, niches)
            : platform === "tiktok"
              ? mapTikTokItem(item, niches)
              : mapYouTubeItem(item, niches);
        if (!mapped) continue;
        await upsertCandidate(input.region.id, mapped, languages[0] ?? "en", actorId);
        upserted++;
      }
    } catch (err) {
      errors.push(`${platform}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return { upserted, errors, runIds };
}

async function upsertCandidate(
  regionId: string,
  profile: DiscoveredProfile,
  language: string,
  apifyRunId: string,
) {
  const id = candidateId(profile.platform, profile.handle, regionId);
  const existing = await db.query.creatorCandidates.findFirst({
    where: and(
      eq(schema.creatorCandidates.handle, profile.handle),
      eq(schema.creatorCandidates.platform, profile.platform),
      eq(schema.creatorCandidates.regionId, regionId),
    ),
  });

  const breakout =
    profile.medianViews12 && profile.followers
      ? String(profile.medianViews12 / Math.max(profile.followers, 1))
      : null;
  const consistency =
    profile.medianViews12 != null ? String(Math.min(1, profile.medianViews12 / 50_000)) : null;

  const values = {
    regionId,
    platform: profile.platform,
    handle: profile.handle,
    profileUrl: profile.profileUrl ?? null,
    displayName: profile.displayName ?? null,
    bio: profile.bio ?? null,
    language: profile.language ?? language,
    followers: profile.followers ?? null,
    medianViews12: profile.medianViews12 != null ? Math.round(profile.medianViews12) : null,
    engagementRate: profile.engagementRate != null ? String(profile.engagementRate) : null,
    breakoutScore: breakout,
    consistencyScore: consistency,
    audienceGeo: profile.audienceGeo ?? null,
    nicheKeywords: profile.nicheKeywords ?? null,
    apifyRunId,
    raw: (profile.raw as Record<string, unknown>) ?? null,
  };

  if (existing) {
    await db
      .update(schema.creatorCandidates)
      .set(values)
      .where(eq(schema.creatorCandidates.id, existing.id));
  } else {
    await db.insert(schema.creatorCandidates).values({
      id: id || randomUUID(),
      status: "discovered",
      ...values,
    });
  }
}
