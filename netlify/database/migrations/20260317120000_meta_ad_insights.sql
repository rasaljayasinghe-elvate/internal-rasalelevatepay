-- Daily campaign-level Meta Ads insights (Marketing API) for bloom / configurable act_*.
CREATE TABLE meta_ad_insights (
  id text PRIMARY KEY,
  ad_account_id text NOT NULL,
  campaign_id text NOT NULL,
  campaign_name text,
  day date NOT NULL,
  spend numeric NOT NULL DEFAULT 0,
  impressions integer NOT NULL DEFAULT 0,
  reach integer,
  clicks integer NOT NULL DEFAULT 0,
  cpc numeric,
  ctr numeric,
  leads integer,
  results integer,
  currency text NOT NULL DEFAULT 'USD',
  actions jsonb,
  raw jsonb,
  synced_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT meta_ad_insights_account_campaign_day UNIQUE (ad_account_id, campaign_id, day)
);

CREATE INDEX meta_ad_insights_day ON meta_ad_insights (day);
CREATE INDEX meta_ad_insights_account_day ON meta_ad_insights (ad_account_id, day);
