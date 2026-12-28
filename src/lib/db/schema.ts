import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  date,
  numeric,
  jsonb,
  pgEnum,
  unique,
} from "drizzle-orm/pg-core";
import type { MetricoolSnapshot } from "../metricool";
import { relations } from "drizzle-orm";

// --- Enums -------------------------------------------------------------

export const callStatusEnum = pgEnum("call_status", [
  "draft",
  "reviewed",
  "published",
]);

export const issueTypeEnum = pgEnum("issue_type", [
  "bug",
  "friction",
  "missing_feature",
  "confusion_or_question",
  "praise",
]);

export const productAreaEnum = pgEnum("product_area", [
  "signup",
  "verification",
  "funding",
  "holding_usd",
  "payout",
  "pricing_and_fx",
  "card",
  "support",
  "trust_and_safety",
  "other",
]);

export const severityEnum = pgEnum("severity", ["s1", "s2", "s3"]);

export const issueReviewStatusEnum = pgEnum("issue_review_status", [
  "pending",
  "approved",
  "rejected",
]);

export const userActivityEnum = pgEnum("user_activity", [
  "not_activated",
  "activated",
  "active",
  "dormant",
]);

// Which call list the person was uploaded from. Separate from activity,
// which is derived from deposit and last-active dates.
export const callCohortEnum = pgEnum("call_cohort", ["depositors_active", "pending_kyc"]);

export const roleEnum = pgEnum("role", ["operator", "reader"]);

export const regionStatusEnum = pgEnum("region_status", ["live", "pilot", "planned"]);

export const candidateStatusEnum = pgEnum("candidate_status", [
  "discovered",
  "scored",
  "shortlisted",
  "rejected",
  "briefed",
]);

export const contentSourceEnum = pgEnum("content_source", [
  "meta",
  "metricool",
  "manual",
  "apify",
]);

// --- Regions ------------------------------------------------------------

export const regions = pgTable("regions", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(), // SL, PH, PK, BD, EG, LATAM-CO, …
  name: text("name").notNull(),
  currency: text("currency").notNull().default("USD"),
  fxRateToUsd: numeric("fx_rate_to_usd").notNull().default("1"),
  language: text("language").notNull().default("en"),
  timezone: text("timezone").notNull().default("UTC"),
  status: regionStatusEnum("status").notNull().default("planned"),
  metaIgAccountId: text("meta_ig_account_id"),
  metaFbPageId: text("meta_fb_page_id"),
  metaAdAccountId: text("meta_ad_account_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// --- Operators / readers (people signing in to the tool) --------------

export const operators = pgTable("operators", {
  id: text("id").primaryKey(), // lowercased email, used as the stable id
  email: text("email").notNull().unique(),
  name: text("name"),
  role: roleEnum("role").notNull().default("reader"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// --- End users of Elevate Pay (joined from the weekly activity sheet) -

export const users = pgTable("users", {
  // Elevate Pay user ID when the sheet has one. An email-only row uses the
  // email address here so the call can still point at a person.
  userId: text("user_id").primaryKey(),
  email: text("email").unique(),
  regionId: text("region_id").references(() => regions.id, { onDelete: "set null" }),
  signupDate: date("signup_date"),
  kycStatus: text("kyc_status"),
  firstDepositDate: date("first_deposit_date"),
  totalDeposited: numeric("total_deposited"),
  totalDepositedUsd: numeric("total_deposited_usd"),
  currency: text("currency").default("USD"),
  payoutCount: integer("payout_count"),
  lastActiveDate: date("last_active_date"),
  activity: userActivityEnum("activity").notNull().default("not_activated"),
  cohort: callCohortEnum("cohort"),
  utmSource: text("utm_source"),
  utmMedium: text("utm_medium"),
  utmCampaign: text("utm_campaign"),
  creatorCode: text("creator_code"),
  dubLinkId: text("dub_link_id"),
  snapshotDate: date("snapshot_date"), // date of the activity sheet row this came from
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// --- Calls --------------------------------------------------------------

export const calls = pgTable("calls", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.userId),
  callDate: date("call_date").notNull(),
  rawTranscriptMasked: text("raw_transcript_masked").notNull(), // redacted transcript only; raw text is never stored
  redactionNotes: text("redaction_notes"), // what was masked, shown to the operator
  summary: text("summary"),
  userGoal: text("user_goal"),
  onboardingStage: productAreaEnum("onboarding_stage"),
  sentiment: text("sentiment"),
  status: callStatusEnum("status").notNull().default("draft"),
  userActivityAtCall: userActivityEnum("user_activity_at_call"),
  cohortAtCall: callCohortEnum("cohort_at_call"),
  extractPromptVersion: text("extract_prompt_version"),
  createdBy: text("created_by").references(() => operators.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// --- Themes (cross-call grouping, R9) -----------------------------------

export const themes = pgTable("themes", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  owner: text("owner"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// --- Issues ---------------------------------------------------------------

export const issues = pgTable("issues", {
  id: text("id").primaryKey(),
  callId: text("call_id")
    .notNull()
    .references(() => calls.id),
  type: issueTypeEnum("type").notNull(),
  productArea: productAreaEnum("product_area").notNull(),
  severity: severityEnum("severity").notNull(),
  quote: text("quote").notNull(), // verbatim, redacted quote from the transcript
  timestampInCall: text("timestamp_in_call"), // free-form, e.g. "12:34"
  reviewStatus: issueReviewStatusEnum("review_status").notNull().default("pending"),
  themeId: text("theme_id").references(() => themes.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// --- Follow-ups -------------------------------------------------------------

export const followUps = pgTable("follow_ups", {
  id: text("id").primaryKey(),
  callId: text("call_id")
    .notNull()
    .references(() => calls.id),
  action: text("action").notNull(),
  owner: text("owner"),
  dueDate: date("due_date"),
  done: boolean("done").notNull().default(false),
});

// --- Creators and campaigns ---------------------------------------------

export const creatorDecisionEnum = pgEnum("creator_decision", [
  "buy_now",
  "test",
  "rescope",
  "hold",
  "skipped",
]);

export const socialPlatformEnum = pgEnum("social_platform", [
  "instagram",
  "tiktok",
  "facebook",
  "youtube",
]);

export const platformFitEnum = pgEnum("platform_fit", [
  "strong",
  "ok",
  "weak",
  "unverified",
  "none",
]);

export const campaignStatusEnum = pgEnum("campaign_status", [
  "planning",
  "live",
  "reviewing",
  "closed",
]);

export const bookingStatusEnum = pgEnum("booking_status", [
  "quoted",
  "confirmed",
  "done",
  "dropped",
]);

export const deliverableFormatEnum = pgEnum("deliverable_format", [
  "reel",
  "video",
  "story",
  "post",
]);

export const deliverableStatusEnum = pgEnum("deliverable_status", [
  "planned",
  "live",
  "missed",
]);

export const invoiceStatusEnum = pgEnum("invoice_status", [
  "not_requested",
  "requested",
  "received",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "unpaid",
  "partially_paid",
  "paid",
]);

export const creators = pgTable("creators", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  regionId: text("region_id").references(() => regions.id, { onDelete: "set null" }),
  decision: creatorDecisionEnum("decision").notNull().default("hold"),
  notes: text("notes"), // condition or reason behind the decision
  // Share of audience in the target region (0–100). Replaces SL-only field.
  targetRegionAudiencePct: numeric("target_region_audience_pct"),
  topCountries: jsonb("top_countries").$type<{ country: string; pct: number }[] | null>(),
  dubLinkId: text("dub_link_id"),
  dubShortUrl: text("dub_short_url"),
  creatorCode: text("creator_code"), // UTM / tracking code used on Activity Sheet
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Quoted analytics from the shortlist, not live campaign results.
export const creatorPlatforms = pgTable("creator_platforms", {
  id: text("id").primaryKey(),
  creatorId: text("creator_id")
    .notNull()
    .references(() => creators.id, { onDelete: "cascade" }),
  platform: socialPlatformEnum("platform").notNull(),
  handle: text("handle"),
  profileUrl: text("profile_url"),
  insightsUrl: text("insights_url"), // link to insights screenshots the creator shared
  followers: integer("followers"),
  avgViews: integer("avg_views"),
  engagementPct: numeric("engagement_pct"),
  fit: platformFitEnum("fit").notNull().default("unverified"),
});

export const creatorRates = pgTable("creator_rates", {
  id: text("id").primaryKey(),
  creatorId: text("creator_id")
    .notNull()
    .references(() => creators.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  amountLocal: numeric("amount_local"),
  currency: text("currency").notNull().default("LKR"),
  amountUsd: numeric("amount_usd"),
  includes: text("includes"),
});

export const campaigns = pgTable("campaigns", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  regionId: text("region_id").references(() => regions.id, { onDelete: "set null" }),
  status: campaignStatusEnum("status").notNull().default("planning"),
  startDate: date("start_date"),
  endDate: date("end_date"),
  notes: text("notes"),
  // Metricool brand (blogId). The API token stays in the server environment.
  metricoolBlogId: text("metricool_blog_id"),
  metricoolSnapshot: jsonb("metricool_snapshot").$type<MetricoolSnapshot | null>(),
  dubLinkId: text("dub_link_id"),
  dubShortUrl: text("dub_short_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const campaignCreators = pgTable(
  "campaign_creators",
  {
    id: text("id").primaryKey(),
    campaignId: text("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    creatorId: text("creator_id")
      .notNull()
      .references(() => creators.id, { onDelete: "cascade" }),
    rateId: text("rate_id").references(() => creatorRates.id, { onDelete: "set null" }),
    agreedLocal: numeric("agreed_local"),
    currency: text("currency").notNull().default("LKR"),
    agreedUsd: numeric("agreed_usd"),
    status: bookingStatusEnum("status").notNull().default("quoted"),
    isSample: boolean("is_sample").notNull().default(false),
    reviewClicks: boolean("review_clicks").notNull().default(false),
    reviewSignups: boolean("review_signups").notNull().default(false),
    dubClicks: integer("dub_clicks"),
    clicks: integer("clicks"),
    signups: integer("signups"),
    kycCompletions: integer("kyc_completions"),
    firstDeposits: integer("first_deposits"),
    depositedVolumeUsd: numeric("deposited_volume_usd"),
    notes: text("notes"),
    // An agreed creator being produced, as opposed to a quote still on the plan.
    lodged: boolean("lodged").notNull().default(false),
    briefSent: boolean("brief_sent").notNull().default(false),
    draftApproved: boolean("draft_approved").notNull().default(false),
    posted: boolean("posted").notNull().default(false),
    goLiveDate: date("go_live_date"),
    deliverableSummary: text("deliverable_summary"),
    emailUrl: text("email_url"),
    invoiceStatus: invoiceStatusEnum("invoice_status").notNull().default("not_requested"),
    paymentStatus: paymentStatusEnum("payment_status"),
    paidDate: date("paid_date"),
    paymentRef: text("payment_ref"),
  },
  (t) => [unique("campaign_creator_unique").on(t.campaignId, t.creatorId)],
);

export const deliverables = pgTable("deliverables", {
  id: text("id").primaryKey(),
  campaignCreatorId: text("campaign_creator_id")
    .notNull()
    .references(() => campaignCreators.id, { onDelete: "cascade" }),
  regionId: text("region_id").references(() => regions.id, { onDelete: "set null" }),
  platform: socialPlatformEnum("platform").notNull(),
  format: deliverableFormatEnum("format").notNull(),
  status: deliverableStatusEnum("status").notNull().default("planned"),
  dueDate: date("due_date"),
  postUrl: text("post_url"),
  insightsUrl: text("insights_url"),
  views: integer("views"),
  likes: integer("likes"),
  comments: integer("comments"),
});

// --- Own-brand content posts (Meta Graph / Metricool cache) -------------

export const contentPosts = pgTable("content_posts", {
  id: text("id").primaryKey(),
  regionId: text("region_id").references(() => regions.id, { onDelete: "set null" }),
  source: contentSourceEnum("source").notNull().default("meta"),
  platform: socialPlatformEnum("platform").notNull(),
  externalId: text("external_id"),
  permalink: text("permalink"),
  caption: text("caption"),
  mediaType: text("media_type"), // IMAGE, VIDEO, REELS, CAROUSEL_ALBUM, …
  postedAt: timestamp("posted_at"),
  views: integer("views"),
  reach: integer("reach"),
  likes: integer("likes"),
  comments: integer("comments"),
  saves: integer("saves"),
  shares: integer("shares"),
  engagementRate: numeric("engagement_rate"),
  boosted: boolean("boosted").notNull().default(false),
  adSpendLocal: numeric("ad_spend_local"),
  adSpendCurrency: text("ad_spend_currency"),
  adSpendUsd: numeric("ad_spend_usd"),
  adResults: integer("ad_results"),
  hookType: text("hook_type"),
  formatTag: text("format_tag"),
  raw: jsonb("raw"),
  syncedAt: timestamp("synced_at").notNull().defaultNow(),
});

export const observations = pgTable("observations", {
  source: text("source").notNull(),
  scope: text("scope").notNull(),
  metric: text("metric").notNull(),
  kind: text("kind").$type<"daily" | "snapshot">().notNull(),
  day: date("day").notNull(),
  value: numeric("value", { mode: "number" }).notNull(),
  observedAt: timestamp("observed_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique("observation_identity").on(t.source, t.scope, t.metric, t.kind, t.day)]);

export const syncRuns = pgTable("sync_runs", {
  id: text("id").primaryKey(),
  source: text("source").notNull(),
  scope: text("scope").notNull(),
  status: text("status").$type<"success" | "partial" | "failed">().notNull(),
  records: integer("records").notNull(),
  finishedAt: timestamp("finished_at", { withTimezone: true }).notNull().defaultNow(),
});

// --- Meta Ads daily campaign insights (Marketing API) -------------------

export const metaAdInsights = pgTable(
  "meta_ad_insights",
  {
    id: text("id").primaryKey(),
    adAccountId: text("ad_account_id").notNull(),
    campaignId: text("campaign_id").notNull(),
    campaignName: text("campaign_name"),
    day: date("day").notNull(),
    spend: numeric("spend").notNull().default("0"),
    impressions: integer("impressions").notNull().default(0),
    reach: integer("reach"),
    clicks: integer("clicks").notNull().default(0),
    cpc: numeric("cpc"),
    ctr: numeric("ctr"),
    leads: integer("leads"),
    results: integer("results"),
    currency: text("currency").notNull().default("USD"),
    actions: jsonb("actions").$type<Record<string, unknown>[] | null>(),
    raw: jsonb("raw"),
    syncedAt: timestamp("synced_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("meta_ad_insights_account_campaign_day").on(
      t.adAccountId,
      t.campaignId,
      t.day,
    ),
  ],
);

// --- Event door check-in (Startup Social) ------------------------------

export const eventGuests = pgTable("event_guests", {
  code: text("code").primaryKey(),
  name: text("name").notNull(),
  company: text("company"),
  photoUrl: text("photo_url"),
  linkedinUrl: text("linkedin_url"),
  confirmed: boolean("confirmed").notNull().default(false),
  isWalkIn: boolean("is_walk_in").notNull().default(false),
  checkedInAt: timestamp("checked_in_at"),
  checkedInBy: text("checked_in_by"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// --- Discovery candidates (Apify + AI scoring) ---------------------------

export const creatorCandidates = pgTable("creator_candidates", {
  id: text("id").primaryKey(),
  regionId: text("region_id").references(() => regions.id, { onDelete: "set null" }),
  platform: socialPlatformEnum("platform").notNull(),
  handle: text("handle").notNull(),
  profileUrl: text("profile_url"),
  displayName: text("display_name"),
  bio: text("bio"),
  language: text("language"),
  followers: integer("followers"),
  medianViews12: integer("median_views_12"),
  engagementRate: numeric("engagement_rate"),
  breakoutScore: numeric("breakout_score"),
  consistencyScore: numeric("consistency_score"),
  audienceGeo: jsonb("audience_geo").$type<{ country: string; pct: number }[] | null>(),
  nicheKeywords: jsonb("niche_keywords").$type<string[] | null>(),
  status: candidateStatusEnum("status").notNull().default("discovered"),
  recommendation: creatorDecisionEnum("recommendation"),
  fitScore: numeric("fit_score"),
  audienceQualityScore: numeric("audience_quality_score"),
  estimatedSignupsLow: integer("estimated_signups_low"),
  estimatedSignupsHigh: integer("estimated_signups_high"),
  estimatedCpaUsd: numeric("estimated_cpa_usd"),
  reasoning: text("reasoning"),
  briefDraft: text("brief_draft"),
  briefLanguage: text("brief_language"),
  promotedCreatorId: text("promoted_creator_id").references(() => creators.id, {
    onDelete: "set null",
  }),
  apifyRunId: text("apify_run_id"),
  raw: jsonb("raw"),
  discoveredAt: timestamp("discovered_at").notNull().defaultNow(),
  scoredAt: timestamp("scored_at"),
  reviewedAt: timestamp("reviewed_at"),
});

// --- Relations ----------------------------------------------------------

export const regionsRelations = relations(regions, ({ many }) => ({
  creators: many(creators),
  campaigns: many(campaigns),
  users: many(users),
  contentPosts: many(contentPosts),
  candidates: many(creatorCandidates),
}));

export const creatorsRelations = relations(creators, ({ one, many }) => ({
  region: one(regions, { fields: [creators.regionId], references: [regions.id] }),
  platforms: many(creatorPlatforms),
  rates: many(creatorRates),
  bookings: many(campaignCreators),
}));

export const creatorPlatformsRelations = relations(creatorPlatforms, ({ one }) => ({
  creator: one(creators, { fields: [creatorPlatforms.creatorId], references: [creators.id] }),
}));

export const creatorRatesRelations = relations(creatorRates, ({ one }) => ({
  creator: one(creators, { fields: [creatorRates.creatorId], references: [creators.id] }),
}));

export const campaignsRelations = relations(campaigns, ({ one, many }) => ({
  region: one(regions, { fields: [campaigns.regionId], references: [regions.id] }),
  bookings: many(campaignCreators),
}));

export const campaignCreatorsRelations = relations(campaignCreators, ({ one, many }) => ({
  campaign: one(campaigns, { fields: [campaignCreators.campaignId], references: [campaigns.id] }),
  creator: one(creators, { fields: [campaignCreators.creatorId], references: [creators.id] }),
  rate: one(creatorRates, { fields: [campaignCreators.rateId], references: [creatorRates.id] }),
  deliverables: many(deliverables),
}));

export const deliverablesRelations = relations(deliverables, ({ one }) => ({
  booking: one(campaignCreators, {
    fields: [deliverables.campaignCreatorId],
    references: [campaignCreators.id],
  }),
  region: one(regions, { fields: [deliverables.regionId], references: [regions.id] }),
}));

export const usersRelations = relations(users, ({ one }) => ({
  region: one(regions, { fields: [users.regionId], references: [regions.id] }),
}));

export const contentPostsRelations = relations(contentPosts, ({ one }) => ({
  region: one(regions, { fields: [contentPosts.regionId], references: [regions.id] }),
}));

export const creatorCandidatesRelations = relations(creatorCandidates, ({ one }) => ({
  region: one(regions, { fields: [creatorCandidates.regionId], references: [regions.id] }),
  promotedCreator: one(creators, {
    fields: [creatorCandidates.promotedCreatorId],
    references: [creators.id],
  }),
}));
