-- Elevate Pay Multi-Region Content & Creator Control Centre
-- Apply with: npm run db:push  (or run this SQL against Neon)
-- Safe to re-run sections carefully; prefer drizzle-kit push for schema sync.

DO $$ BEGIN
  CREATE TYPE region_status AS ENUM ('live', 'pilot', 'planned');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE candidate_status AS ENUM ('discovered', 'scored', 'shortlisted', 'rejected', 'briefed');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE content_source AS ENUM ('meta', 'metricool', 'manual');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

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

ALTER TABLE users ADD COLUMN IF NOT EXISTS region_id text REFERENCES regions(id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS total_deposited_usd numeric;
ALTER TABLE users ADD COLUMN IF NOT EXISTS currency text DEFAULT 'USD';
ALTER TABLE users ADD COLUMN IF NOT EXISTS utm_source text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS utm_medium text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS utm_campaign text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS creator_code text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS dub_link_id text;

ALTER TABLE creators ADD COLUMN IF NOT EXISTS region_id text REFERENCES regions(id) ON DELETE SET NULL;
ALTER TABLE creators ADD COLUMN IF NOT EXISTS target_region_audience_pct numeric;
ALTER TABLE creators ADD COLUMN IF NOT EXISTS top_countries jsonb;
ALTER TABLE creators ADD COLUMN IF NOT EXISTS dub_link_id text;
ALTER TABLE creators ADD COLUMN IF NOT EXISTS dub_short_url text;
ALTER TABLE creators ADD COLUMN IF NOT EXISTS creator_code text;

-- Migrate SL-only audience % into the generalised column when present.
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'creators' AND column_name = 'sl_audience_pct'
  ) THEN
    UPDATE creators
    SET target_region_audience_pct = COALESCE(target_region_audience_pct, sl_audience_pct)
    WHERE sl_audience_pct IS NOT NULL;
  END IF;
END $$;

ALTER TABLE creator_rates ADD COLUMN IF NOT EXISTS amount_local numeric;
ALTER TABLE creator_rates ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'LKR';
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'creator_rates' AND column_name = 'amount_lkr'
  ) THEN
    UPDATE creator_rates
    SET amount_local = COALESCE(amount_local, amount_lkr)
    WHERE amount_lkr IS NOT NULL;
  END IF;
END $$;

ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS region_id text REFERENCES regions(id) ON DELETE SET NULL;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS dub_link_id text;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS dub_short_url text;

ALTER TABLE campaign_creators ADD COLUMN IF NOT EXISTS agreed_local numeric;
ALTER TABLE campaign_creators ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'LKR';
ALTER TABLE campaign_creators ADD COLUMN IF NOT EXISTS agreed_usd numeric;
ALTER TABLE campaign_creators ADD COLUMN IF NOT EXISTS clicks integer;
ALTER TABLE campaign_creators ADD COLUMN IF NOT EXISTS deposited_volume_usd numeric;
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'campaign_creators' AND column_name = 'agreed_lkr'
  ) THEN
    UPDATE campaign_creators
    SET agreed_local = COALESCE(agreed_local, agreed_lkr)
    WHERE agreed_lkr IS NOT NULL;
  END IF;
END $$;

ALTER TABLE deliverables ADD COLUMN IF NOT EXISTS region_id text REFERENCES regions(id) ON DELETE SET NULL;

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

-- Default existing rows to Sri Lanka once the region is seeded.
-- UPDATE creators SET region_id = 'reg_sl' WHERE region_id IS NULL;
-- UPDATE campaigns SET region_id = 'reg_sl' WHERE region_id IS NULL;
-- UPDATE users SET region_id = 'reg_sl' WHERE region_id IS NULL;
