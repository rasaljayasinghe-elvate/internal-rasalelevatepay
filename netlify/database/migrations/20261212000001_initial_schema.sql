-- Complete Elevate Pay schema for a brand-new empty Postgres database.
-- Idempotent: safe to re-run (CREATE TYPE / CREATE TABLE IF NOT EXISTS).

DO $$ BEGIN CREATE TYPE call_status AS ENUM ('draft', 'reviewed', 'published'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE issue_type AS ENUM ('bug', 'friction', 'missing_feature', 'confusion_or_question', 'praise'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE product_area AS ENUM ('signup', 'verification', 'funding', 'holding_usd', 'payout', 'pricing_and_fx', 'card', 'support', 'trust_and_safety', 'other'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE severity AS ENUM ('s1', 's2', 's3'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE issue_review_status AS ENUM ('pending', 'approved', 'rejected'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE user_activity AS ENUM ('not_activated', 'activated', 'active', 'dormant'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE call_cohort AS ENUM ('depositors_active', 'pending_kyc'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE role AS ENUM ('operator', 'reader'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE region_status AS ENUM ('live', 'pilot', 'planned'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE candidate_status AS ENUM ('discovered', 'scored', 'shortlisted', 'rejected', 'briefed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE content_source AS ENUM ('meta', 'metricool', 'manual'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE creator_decision AS ENUM ('buy_now', 'test', 'rescope', 'hold', 'skipped'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE social_platform AS ENUM ('instagram', 'tiktok', 'facebook', 'youtube'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE platform_fit AS ENUM ('strong', 'ok', 'weak', 'unverified', 'none'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE campaign_status AS ENUM ('planning', 'live', 'reviewing', 'closed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE booking_status AS ENUM ('quoted', 'confirmed', 'done', 'dropped'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE deliverable_format AS ENUM ('reel', 'video', 'story', 'post'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE deliverable_status AS ENUM ('planned', 'live', 'missed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE invoice_status AS ENUM ('not_requested', 'requested', 'received'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE payment_status AS ENUM ('unpaid', 'partially_paid', 'paid'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS regions (
  id text PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  fx_rate_to_usd numeric NOT NULL DEFAULT '1',
  language text NOT NULL DEFAULT 'en',
  timezone text NOT NULL DEFAULT 'UTC',
  status region_status NOT NULL DEFAULT 'planned',
  meta_ig_account_id text,
  meta_fb_page_id text,
  meta_ad_account_id text,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS operators (
  id text PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name text,
  role role NOT NULL DEFAULT 'reader',
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  user_id text PRIMARY KEY,
  email text UNIQUE,
  region_id text REFERENCES regions(id) ON DELETE SET NULL,
  signup_date date,
  kyc_status text,
  first_deposit_date date,
  total_deposited numeric,
  total_deposited_usd numeric,
  currency text DEFAULT 'USD',
  payout_count integer,
  last_active_date date,
  activity user_activity NOT NULL DEFAULT 'not_activated',
  cohort call_cohort,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  creator_code text,
  dub_link_id text,
  snapshot_date date,
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS calls (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(user_id),
  call_date date NOT NULL,
  raw_transcript_masked text NOT NULL,
  redaction_notes text,
  summary text,
  user_goal text,
  onboarding_stage product_area,
  sentiment text,
  status call_status NOT NULL DEFAULT 'draft',
  user_activity_at_call user_activity,
  cohort_at_call call_cohort,
  extract_prompt_version text,
  created_by text REFERENCES operators(id),
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS themes (
  id text PRIMARY KEY,
  title text NOT NULL,
  owner text,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS issues (
  id text PRIMARY KEY,
  call_id text NOT NULL REFERENCES calls(id),
  type issue_type NOT NULL,
  product_area product_area NOT NULL,
  severity severity NOT NULL,
  quote text NOT NULL,
  timestamp_in_call text,
  review_status issue_review_status NOT NULL DEFAULT 'pending',
  theme_id text REFERENCES themes(id),
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS follow_ups (
  id text PRIMARY KEY,
  call_id text NOT NULL REFERENCES calls(id),
  action text NOT NULL,
  owner text,
  due_date date,
  done boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS creators (
  id text PRIMARY KEY,
  name text NOT NULL,
  region_id text REFERENCES regions(id) ON DELETE SET NULL,
  decision creator_decision NOT NULL DEFAULT 'hold',
  notes text,
  target_region_audience_pct numeric,
  top_countries jsonb,
  dub_link_id text,
  dub_short_url text,
  creator_code text,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS creator_platforms (
  id text PRIMARY KEY,
  creator_id text NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  platform social_platform NOT NULL,
  handle text,
  profile_url text,
  insights_url text,
  followers integer,
  avg_views integer,
  engagement_pct numeric,
  fit platform_fit NOT NULL DEFAULT 'unverified'
);

CREATE TABLE IF NOT EXISTS creator_rates (
  id text PRIMARY KEY,
  creator_id text NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  label text NOT NULL,
  amount_local numeric,
  currency text NOT NULL DEFAULT 'LKR',
  amount_usd numeric,
  includes text
);

CREATE TABLE IF NOT EXISTS campaigns (
  id text PRIMARY KEY,
  name text NOT NULL,
  region_id text REFERENCES regions(id) ON DELETE SET NULL,
  status campaign_status NOT NULL DEFAULT 'planning',
  start_date date,
  end_date date,
  notes text,
  metricool_blog_id text,
  metricool_snapshot jsonb,
  dub_link_id text,
  dub_short_url text,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS campaign_creators (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  creator_id text NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  rate_id text REFERENCES creator_rates(id) ON DELETE SET NULL,
  agreed_local numeric,
  currency text NOT NULL DEFAULT 'LKR',
  agreed_usd numeric,
  status booking_status NOT NULL DEFAULT 'quoted',
  clicks integer,
  signups integer,
  kyc_completions integer,
  first_deposits integer,
  deposited_volume_usd numeric,
  notes text,
  lodged boolean NOT NULL DEFAULT false,
  brief_sent boolean NOT NULL DEFAULT false,
  draft_approved boolean NOT NULL DEFAULT false,
  posted boolean NOT NULL DEFAULT false,
  go_live_date date,
  deliverable_summary text,
  email_url text,
  invoice_status invoice_status NOT NULL DEFAULT 'not_requested',
  payment_status payment_status,
  paid_date date,
  payment_ref text,
  CONSTRAINT campaign_creator_unique UNIQUE (campaign_id, creator_id)
);

CREATE TABLE IF NOT EXISTS deliverables (
  id text PRIMARY KEY,
  campaign_creator_id text NOT NULL REFERENCES campaign_creators(id) ON DELETE CASCADE,
  region_id text REFERENCES regions(id) ON DELETE SET NULL,
  platform social_platform NOT NULL,
  format deliverable_format NOT NULL,
  status deliverable_status NOT NULL DEFAULT 'planned',
  due_date date,
  post_url text,
  insights_url text,
  views integer,
  likes integer,
  comments integer
);

CREATE TABLE IF NOT EXISTS content_posts (
  id text PRIMARY KEY,
  region_id text REFERENCES regions(id) ON DELETE SET NULL,
  source content_source NOT NULL DEFAULT 'meta',
  platform social_platform NOT NULL,
  external_id text,
  permalink text,
  caption text,
  media_type text,
  posted_at timestamp,
  views integer,
  reach integer,
  likes integer,
  comments integer,
  saves integer,
  shares integer,
  engagement_rate numeric,
  boosted boolean NOT NULL DEFAULT false,
  ad_spend_local numeric,
  ad_spend_currency text,
  ad_spend_usd numeric,
  ad_results integer,
  hook_type text,
  format_tag text,
  raw jsonb,
  synced_at timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS creator_candidates (
  id text PRIMARY KEY,
  region_id text REFERENCES regions(id) ON DELETE SET NULL,
  platform social_platform NOT NULL,
  handle text NOT NULL,
  profile_url text,
  display_name text,
  bio text,
  language text,
  followers integer,
  median_views_12 integer,
  engagement_rate numeric,
  breakout_score numeric,
  consistency_score numeric,
  audience_geo jsonb,
  niche_keywords jsonb,
  status candidate_status NOT NULL DEFAULT 'discovered',
  recommendation creator_decision,
  fit_score numeric,
  audience_quality_score numeric,
  estimated_signups_low integer,
  estimated_signups_high integer,
  estimated_cpa_usd numeric,
  reasoning text,
  brief_draft text,
  brief_language text,
  promoted_creator_id text REFERENCES creators(id) ON DELETE SET NULL,
  apify_run_id text,
  raw jsonb,
  discovered_at timestamp NOT NULL DEFAULT now(),
  scored_at timestamp,
  reviewed_at timestamp
);

CREATE INDEX IF NOT EXISTS idx_users_region_id ON users(region_id);
CREATE INDEX IF NOT EXISTS idx_creators_region_id ON creators(region_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_region_id ON campaigns(region_id);
CREATE INDEX IF NOT EXISTS idx_content_posts_region_id ON content_posts(region_id);
CREATE INDEX IF NOT EXISTS idx_creator_candidates_region_id ON creator_candidates(region_id);
CREATE INDEX IF NOT EXISTS idx_creator_platforms_creator_id ON creator_platforms(creator_id);
CREATE INDEX IF NOT EXISTS idx_creator_rates_creator_id ON creator_rates(creator_id);
CREATE INDEX IF NOT EXISTS idx_campaign_creators_campaign_id ON campaign_creators(campaign_id);
CREATE INDEX IF NOT EXISTS idx_deliverables_campaign_creator_id ON deliverables(campaign_creator_id);
CREATE INDEX IF NOT EXISTS idx_calls_user_id ON calls(user_id);
CREATE INDEX IF NOT EXISTS idx_issues_call_id ON issues(call_id);
