// Idempotent seed: regions (SL live + LatAm pilot/planned), sample users,
// Sri Lanka creator shortlist, and the November 2026 SL baseline campaign.
// Does not invent signup/click numbers. Run with: npm run db:seed
import { and, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "./index";

type Platform = (typeof schema.socialPlatformEnum.enumValues)[number];
type Fit = (typeof schema.platformFitEnum.enumValues)[number];
type Decision = (typeof schema.creatorDecisionEnum.enumValues)[number];

type SeedCreator = {
  id: string;
  name: string;
  decision: Decision;
  notes: string;
  targetRegionAudiencePct?: number;
  platforms: {
    platform: Platform;
    fit: Fit;
    handle?: string;
    followers?: number;
    avgViews?: number;
    engagementPct?: number;
  }[];
  rates: { key: string; label: string; amountLocal: number; amountUsd?: number; includes?: string }[];
};

// Engagement is the lower of the two tool checks, and avg views the
// conservative figure, matching how the paper ranks cost per view.
const CREATORS: SeedCreator[] = [
  {
    id: "cr_hesara",
    name: "Hesara Yagi",
    decision: "buy_now",
    notes: "Only creator strong on all three platforms. Ask for the iPhone-videography version. Week 1 slot.",
    targetRegionAudiencePct: 89.8,
    platforms: [
      { platform: "instagram", fit: "strong", followers: 49_000, avgViews: 69_000, engagementPct: 5.3 },
      { platform: "tiktok", fit: "strong", followers: 257_500, avgViews: 206_000, engagementPct: 8.9 },
      { platform: "facebook", fit: "strong", handle: "hesara.yagi", followers: 92_000 },
    ],
    rates: [
      { key: "pkg", label: "3-platform package", amountLocal: 160_000, amountUsd: 484, includes: "TikTok, Instagram and Facebook" },
      { key: "fb", label: "Facebook reel", amountLocal: 70_000, includes: "Already inside the 3-platform package" },
    ],
  },
  {
    id: "cr_viren",
    name: "Viren Fernando",
    decision: "buy_now",
    notes: "Confirm his TikTok handle and Facebook page before the 50% advance. We found no TikTok. FDO Show page (186K) not yet linked to him.",
    platforms: [
      { platform: "instagram", fit: "strong", followers: 70_000, avgViews: 97_000, engagementPct: 6.7 },
      { platform: "tiktok", fit: "none" },
      { platform: "facebook", fit: "unverified", handle: "FDO Show", followers: 186_000 },
    ],
    rates: [
      { key: "pkg", label: "Instagram + TikTok", amountLocal: 140_000, amountUsd: 424 },
      { key: "fb", label: "Facebook add-on", amountLocal: 20_000, includes: "Only if the FDO Show page is confirmed as his" },
    ],
  },
  {
    id: "cr_lelumi",
    name: "Lelumi Jagoda",
    decision: "buy_now",
    notes: "Cheapest reach on the list, but a 7.6K account. Buy the TikTok add-on only after she shares screenshots.",
    platforms: [
      { platform: "instagram", fit: "strong", followers: 7_600, avgViews: 22_000, engagementPct: 6.2 },
      { platform: "tiktok", fit: "unverified", followers: 26_300 },
      { platform: "facebook", fit: "none" },
    ],
    rates: [
      { key: "pkg", label: "Instagram reel", amountLocal: 20_000, amountUsd: 61 },
      { key: "tt", label: "TikTok add-on", amountLocal: 25_000, includes: "Only after she shares TikTok screenshots" },
    ],
  },
  {
    id: "cr_anderson",
    name: "Anderson Kirubaharan",
    decision: "test",
    notes: "The two tools disagree on his Instagram engagement (14.7% vs 4.1%). Get the 30K content-reuse fee written into the deal.",
    targetRegionAudiencePct: 85.8,
    platforms: [
      { platform: "instagram", fit: "strong", followers: 91_000, avgViews: 48_000, engagementPct: 4.1 },
      { platform: "tiktok", fit: "weak", followers: 89_600, avgViews: 12_800, engagementPct: 8.1 },
      { platform: "facebook", fit: "weak", handle: "anderson.kirubaharan", followers: 8_500 },
    ],
    rates: [
      { key: "pkg", label: "Instagram + TikTok", amountLocal: 120_000, amountUsd: 363 },
      { key: "reuse", label: "Content-reuse fee", amountLocal: 30_000 },
    ],
  },
  {
    id: "cr_navidi",
    name: "Navidi Rapiyael",
    decision: "test",
    notes: "Best TikTok value after Hesara. Boosting rights included. Add Facebook only with her insights.",
    targetRegionAudiencePct: 83.7,
    platforms: [
      { platform: "instagram", fit: "ok", followers: 72_000, avgViews: 23_000, engagementPct: 1.6 },
      { platform: "tiktok", fit: "ok", followers: 46_600, avgViews: 27_400, engagementPct: 7.3 },
      { platform: "facebook", fit: "unverified", handle: "Navidirapiyael", followers: 35_700 },
    ],
    rates: [
      { key: "pkg", label: "TikTok + Instagram", amountLocal: 100_000, amountUsd: 302, includes: "Boosting rights included" },
      { key: "fb", label: "Facebook add-on", amountLocal: 25_000, includes: "Only with her insights" },
    ],
  },
  {
    id: "cr_sanuliya",
    name: "Sanuliya",
    decision: "test",
    notes: "Confirm which platforms 210K covers. Engagement split across the tools (0.9% vs 5.2% on Instagram). Only 17 comments against 2.1K likes on TikTok, so spot check before paying.",
    targetRegionAudiencePct: 89.7,
    platforms: [
      { platform: "instagram", fit: "ok", followers: 80_000, avgViews: 87_000, engagementPct: 0.9 },
      { platform: "tiktok", fit: "ok", followers: 245_400, avgViews: 24_900, engagementPct: 9.8 },
      { platform: "facebook", fit: "none" },
    ],
    rates: [{ key: "pkg", label: "Package (scope not in tracker)", amountLocal: 210_000, amountUsd: 635 }],
  },
  {
    id: "cr_sherangi",
    name: "Sherangi Natasha",
    decision: "rescope",
    notes: "Costs LKR 5,700 per 1K views on Instagram + TikTok. Ask to move to TikTok-only (70,000).",
    targetRegionAudiencePct: 85.8,
    platforms: [
      { platform: "instagram", fit: "weak", followers: 114_000, avgViews: 10_400, engagementPct: 0.4 },
      { platform: "tiktok", fit: "ok", followers: 175_400, avgViews: 18_600, engagementPct: 9.4 },
      { platform: "facebook", fit: "unverified", handle: "Sherangi Natasha", followers: 40_000 },
    ],
    rates: [
      { key: "pkg", label: "Agreed 3-platform", amountLocal: 170_000, amountUsd: 514 },
      { key: "tt", label: "TikTok only (proposed)", amountLocal: 70_000 },
    ],
  },
  {
    id: "cr_reshalee",
    name: "Reshalee",
    decision: "hold",
    notes: "No reach case at LKR 2,273 per 1K views on Instagram.",
    platforms: [
      { platform: "instagram", fit: "ok", followers: 31_000, avgViews: 22_000, engagementPct: 1.5 },
      { platform: "tiktok", fit: "weak", followers: 19_300, avgViews: 8_500, engagementPct: 6.7 },
      { platform: "facebook", fit: "none" },
    ],
    rates: [{ key: "pkg", label: "Instagram reel", amountLocal: 50_000 }],
  },
  {
    id: "cr_shaveena",
    name: "Shaveena Boange",
    decision: "hold",
    notes: "No reach case. Lowest Sri Lankan audience on the list (63%).",
    targetRegionAudiencePct: 63.2,
    platforms: [
      { platform: "instagram", fit: "weak", avgViews: 18_000 },
      { platform: "tiktok", fit: "weak", followers: 8_500, avgViews: 7_200, engagementPct: 6.9 },
      { platform: "facebook", fit: "none" },
    ],
    rates: [{ key: "pkg", label: "Instagram reel", amountLocal: 65_000 }],
  },
  {
    id: "cr_megara",
    name: "Megara Wijemanne",
    decision: "hold",
    notes: "No reach case. Revisit only as a cheap UGC asset.",
    platforms: [
      { platform: "instagram", fit: "weak", avgViews: 6_200 },
      { platform: "tiktok", fit: "weak", avgViews: 1_700 },
      { platform: "facebook", fit: "none", handle: "megaraaah", followers: 431 },
    ],
    rates: [{ key: "pkg", label: "Instagram + TikTok", amountLocal: 40_000, includes: "Instagram video + story option" }],
  },
  {
    id: "cr_chamanthi",
    name: "Chamanthi Bandara",
    decision: "hold",
    notes: "No reach case. Revisit only as a cheap UGC asset. First-check figure of 24K average likes was a glitch.",
    targetRegionAudiencePct: 87.3,
    platforms: [
      { platform: "instagram", fit: "weak", avgViews: 4_100, engagementPct: 1.6 },
      { platform: "tiktok", fit: "weak", avgViews: 2_400 },
      { platform: "facebook", fit: "none" },
    ],
    rates: [{ key: "pkg", label: "Instagram reel", amountLocal: 35_000 }],
  },
  {
    id: "cr_yasasi",
    name: "Yasasi Kushlani",
    decision: "hold",
    notes: "No reach case at LKR 6,723 per 1K views. No TikTok found; Facebook page inactive since 2019.",
    targetRegionAudiencePct: 87.0,
    platforms: [
      { platform: "instagram", fit: "weak", avgViews: 11_900 },
      { platform: "tiktok", fit: "none" },
      { platform: "facebook", fit: "none", handle: "yasassy96", followers: 2_100 },
    ],
    rates: [{ key: "pkg", label: "Instagram reel", amountLocal: 80_000 }],
  },
  {
    id: "cr_thaveesha",
    name: "Thaveesha Akurugoda",
    decision: "skipped",
    notes: "TikTok is her target but no averages and no Instagram figures. Unlocks with: TikTok analytics screenshot.",
    platforms: [{ platform: "tiktok", fit: "unverified", followers: 67_300 }],
    rates: [{ key: "pkg", label: "TikTok video", amountLocal: 50_000 }],
  },
  {
    id: "cr_dinithi",
    name: "Dinithi Thilakaratne",
    decision: "skipped",
    notes: "TikTok has no averages; Facebook \"7.5K+\" unverified; no Instagram link. Unlocks with: screenshots and Instagram handle.",
    platforms: [
      { platform: "tiktok", fit: "unverified", followers: 13_300 },
      { platform: "facebook", fit: "unverified", followers: 7_500 },
    ],
    rates: [],
  },
  {
    id: "cr_alosha",
    name: "Alosha Herath",
    decision: "skipped",
    notes: "No Instagram analytics. The TikTok account found has 13 followers and looks unconfirmed. Unlocks with: Instagram insights and the correct TikTok.",
    platforms: [{ platform: "tiktok", fit: "unverified", followers: 13 }],
    rates: [],
  },
  {
    id: "cr_sushmita",
    name: "Sushmita Wijayaratna",
    decision: "skipped",
    notes: "Replied but no rate yet. Instagram reach 81K, engagement 0.77%. Unlocks with: a quoted rate.",
    platforms: [{ platform: "instagram", fit: "unverified", engagementPct: 0.77 }],
    rates: [],
  },
  {
    id: "cr_senuri",
    name: "Senuri Rupasinghe",
    decision: "skipped",
    notes: "Not yet contacted, no rate. Instagram reach 67K, engagement 1.1%. Unlocks with: outreach and a quoted rate.",
    platforms: [{ platform: "instagram", fit: "unverified", engagementPct: 1.1 }],
    rates: [],
  },
];

const CAMPAIGN_ID = "cmp_sl_nov_2026";

// Buy-now set. Deliverables assume one post per platform in each package.
const BOOKINGS: {
  creatorId: string;
  rateKey: string;
  agreedLocal: number;
  notes?: string;
  posts: { platform: Platform; format: "reel" | "video" }[];
}[] = [
  {
    creatorId: "cr_hesara",
    rateKey: "pkg",
    agreedLocal: 160_000,
    posts: [
      { platform: "tiktok", format: "video" },
      { platform: "instagram", format: "reel" },
      { platform: "facebook", format: "reel" },
    ],
  },
  {
    creatorId: "cr_viren",
    rateKey: "pkg",
    agreedLocal: 140_000,
    notes: "50% advance on contract, after he confirms his TikTok handle and Facebook page.",
    posts: [
      { platform: "instagram", format: "reel" },
      { platform: "tiktok", format: "video" },
    ],
  },
  {
    creatorId: "cr_lelumi",
    rateKey: "pkg",
    agreedLocal: 20_000,
    posts: [{ platform: "instagram", format: "reel" }],
  },
];

async function seedUsers() {
  await db
    .insert(schema.users)
    .values([
      {
        userId: "u_1001",
        regionId: "reg_sl",
        signupDate: "2026-09-01",
        kycStatus: "verified",
        firstDepositDate: "2026-09-03",
        totalDeposited: "1200.00",
        totalDepositedUsd: "1200.00",
        currency: "USD",
        payoutCount: 2,
        lastActiveDate: "2026-10-05",
        activity: "active",
        snapshotDate: "2026-10-06",
      },
      {
        userId: "u_1002",
        regionId: "reg_sl",
        signupDate: "2026-09-20",
        kycStatus: "pending",
        activity: "not_activated",
        snapshotDate: "2026-10-06",
      },
      {
        userId: "u_1003",
        regionId: "reg_sl",
        signupDate: "2026-07-01",
        kycStatus: "verified",
        firstDepositDate: "2026-07-05",
        totalDeposited: "300.00",
        totalDepositedUsd: "300.00",
        currency: "USD",
        payoutCount: 1,
        lastActiveDate: "2026-08-01",
        activity: "dormant",
        snapshotDate: "2026-10-06",
      },
    ])
    .onConflictDoNothing();
}

async function seedCreators() {
  await db
    .insert(schema.creators)
    .values(
      CREATORS.map((c) => ({
        id: c.id,
        name: c.name,
        regionId: "reg_sl",
        decision: c.decision,
        notes: c.notes,
        targetRegionAudiencePct: c.targetRegionAudiencePct?.toString(),
      })),
    )
    .onConflictDoNothing();

  const platforms = CREATORS.flatMap((c) =>
    c.platforms.map((p) => ({
      id: `${c.id}_${p.platform}`,
      creatorId: c.id,
      platform: p.platform,
      fit: p.fit,
      handle: p.handle,
      followers: p.followers,
      avgViews: p.avgViews,
      engagementPct: p.engagementPct?.toString(),
    })),
  );
  await db.insert(schema.creatorPlatforms).values(platforms).onConflictDoNothing();

  const rates = CREATORS.flatMap((c) =>
    c.rates.map((r) => ({
      id: `${c.id}_rate_${r.key}`,
      creatorId: c.id,
      label: r.label,
      amountLocal: String(r.amountLocal),
      currency: "LKR",
      amountUsd: r.amountUsd?.toString(),
      includes: r.includes,
    })),
  );
  await db.insert(schema.creatorRates).values(rates).onConflictDoNothing();
}

async function seedCampaign() {
  await db
    .insert(schema.campaigns)
    .values({
      id: CAMPAIGN_ID,
      name: "Sri Lanka creators · Nov 2026",
      status: "planning",
      regionId: "reg_sl",
      startDate: "2026-11-01",
      endDate: "2026-11-30",
      notes:
        "November 2026 Sri Lanka baseline from the shortlist (Hesara, Viren, Lelumi buy-now; Hesara + Navidi lodged). " +
        "Spend is seeded from agreed packages. Clicks, signups, KYC and deposits are NOT invented — sync from Dub + Activity Sheet.",
    })
    .onConflictDoNothing();

  for (const b of BOOKINGS) {
    const bookingId = `${CAMPAIGN_ID}_${b.creatorId}`;
    await db
      .insert(schema.campaignCreators)
      .values({
        id: bookingId,
        campaignId: CAMPAIGN_ID,
        creatorId: b.creatorId,
        rateId: `${b.creatorId}_rate_${b.rateKey}`,
        agreedLocal: String(b.agreedLocal),
        currency: "LKR",
        agreedUsd: null,
        status: "quoted",
        notes: b.notes,
      })
      .onConflictDoNothing();
    await db
      .insert(schema.deliverables)
      .values(
        b.posts.map((p) => ({
          id: `${bookingId}_${p.platform}`,
          campaignCreatorId: bookingId,
          platform: p.platform,
          format: p.format,
          status: "planned" as const,
        })),
      )
      .onConflictDoNothing();
  }

  await lodgeActiveDeals();
}

// Deals already agreed in the Active campaigns board. Re-running the seed
// does not overwrite a creator who has already been lodged.
const ACTIVE_DEALS: {
  creatorId: string;
  rateKey: string;
  agreedLocal: number;
  goLiveDate: string;
  deliverableSummary: string;
  emailUrl: string;
  notes: string;
  posts: { platform: Platform; format: "reel" | "video" }[];
}[] = [
  {
    creatorId: "cr_hesara",
    rateKey: "pkg",
    agreedLocal: 160_000,
    goLiveDate: "2026-10-27",
    deliverableSummary: "All-in package across 3 platforms. The welcome email does not list the exact pieces.",
    emailUrl:
      "https://mail.google.com/mail/?authuser=rasal.jayasinghe@elevatepay.co#all/thread-a:r5136523844929373491",
    notes:
      "Welcome aboard email of 12 Oct 2026 agrees LKR 160,000 for 3 platforms and asks for an invoice and bank details. The email says 50% upfront, which conflicts with the 100% upfront rule. There is no payment evidence, and the brief is not in the thread.",
    posts: [
      { platform: "tiktok", format: "video" },
      { platform: "instagram", format: "reel" },
      { platform: "facebook", format: "reel" },
    ],
  },
  {
    creatorId: "cr_navidi",
    rateKey: "pkg",
    agreedLocal: 100_000,
    goLiveDate: "2026-10-27",
    deliverableSummary: "Instagram and TikTok. The welcome email does not list the exact pieces.",
    emailUrl:
      "https://mail.google.com/mail/?authuser=rasal.jayasinghe@elevatepay.co#all/thread-a:r-5083077633155228057",
    notes:
      "Welcome aboard email of 13 Oct 2026 agrees LKR 100,000 for Instagram and TikTok and asks for an invoice and bank details. The email says 50% upfront, which conflicts with the 100% upfront rule. There is no payment evidence.",
    posts: [
      { platform: "instagram", format: "reel" },
      { platform: "tiktok", format: "video" },
    ],
  },
];

async function lodgeActiveDeals() {
  await db
    .update(schema.campaigns)
    .set({
      startDate: sql`coalesce(${schema.campaigns.startDate}, '2026-10-12')`,
      endDate: sql`coalesce(${schema.campaigns.endDate}, '2026-10-27')`,
      notes: sql`replace(${schema.campaigns.notes}, 'Tests to add once scope and rates are confirmed: Anderson, Navidi, Sanuliya (LKR 430,000). ', 'Hesara and Navidi are lodged for a 27 Oct go-live. Tests still to confirm: Anderson and Sanuliya. ')`,
    })
    .where(eq(schema.campaigns.id, CAMPAIGN_ID));

  for (const deal of ACTIVE_DEALS) {
    const existing = await db.query.campaignCreators.findFirst({
      where: and(
        eq(schema.campaignCreators.campaignId, CAMPAIGN_ID),
        eq(schema.campaignCreators.creatorId, deal.creatorId),
      ),
    });
    const fields = {
      lodged: true,
      status: "confirmed" as const,
      agreedLocal: String(deal.agreedLocal),
      currency: "LKR",
      agreedUsd: null,
      rateId: `${deal.creatorId}_rate_${deal.rateKey}`,
      goLiveDate: deal.goLiveDate,
      deliverableSummary: deal.deliverableSummary,
      emailUrl: deal.emailUrl,
      invoiceStatus: "requested" as const,
      briefSent: false,
      draftApproved: false,
      posted: false,
      notes: deal.notes,
    };
    const bookingId = existing?.id ?? `${CAMPAIGN_ID}_${deal.creatorId}`;
    if (!existing) {
      await db.insert(schema.campaignCreators).values({
        id: bookingId,
        campaignId: CAMPAIGN_ID,
        creatorId: deal.creatorId,
        ...fields,
      });
    } else if (!existing.lodged) {
      await db.update(schema.campaignCreators).set(fields).where(eq(schema.campaignCreators.id, existing.id));
    } else {
      continue;
    }

    await db
      .insert(schema.deliverables)
      .values(
        deal.posts.map((post) => ({
          id: `${CAMPAIGN_ID}_${deal.creatorId}_${post.platform}`,
          campaignCreatorId: bookingId,
          platform: post.platform,
          format: post.format,
          status: "planned" as const,
          dueDate: deal.goLiveDate,
        })),
      )
      .onConflictDoNothing();
    await db
      .update(schema.deliverables)
      .set({ dueDate: deal.goLiveDate })
      .where(and(eq(schema.deliverables.campaignCreatorId, bookingId), isNull(schema.deliverables.dueDate)));
  }
}

async function seedRegions() {
  const { REGION_CATALOGUE } = await import("../regions");
  for (const r of REGION_CATALOGUE) {
    await db
      .insert(schema.regions)
      .values({
        id: r.id,
        code: r.code,
        name: r.name,
        currency: r.currency,
        fxRateToUsd: r.fxRateToUsd,
        language: r.language,
        timezone: r.timezone,
        status: r.status,
        metaIgAccountId: r.metaIgAccountId,
        metaFbPageId: r.metaFbPageId,
        metaAdAccountId: r.metaAdAccountId,
      })
      .onConflictDoUpdate({
        target: schema.regions.id,
        set: {
          code: r.code,
          name: r.name,
          currency: r.currency,
          fxRateToUsd: r.fxRateToUsd,
          language: r.language,
          timezone: r.timezone,
          status: r.status,
        },
      });
  }
}

async function main() {
  await seedRegions();
  await seedUsers();
  await seedCreators();
  await seedCampaign();
  console.log(
    `Seeded regions, sample users, ${CREATORS.length} Sri Lanka creators and the Nov 2026 baseline campaign.`,
  );
  console.log(
    "Note: signup/click numbers are intentionally left blank — fill from Dub + Activity Sheet, do not invent.",
  );
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
