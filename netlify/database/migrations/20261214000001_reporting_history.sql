-- Legacy Dub wrote directly into manual fields, without provenance. Preserve
-- originals for review (including creators whose links were later removed).
ALTER TABLE campaign_creators
  ADD COLUMN is_sample boolean NOT NULL DEFAULT false,
  ADD COLUMN review_clicks boolean NOT NULL DEFAULT false,
  ADD COLUMN review_signups boolean NOT NULL DEFAULT false,
  ADD COLUMN dub_clicks integer;
-- Initialize only the new flags. Old Dub never copied zero leads.
UPDATE campaign_creators SET review_clicks = clicks IS NOT NULL,
  review_signups = COALESCE(signups > 0, false)
WHERE clicks IS NOT NULL OR signups > 0;

CREATE FUNCTION booking_result_review() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.clicks IS NULL THEN NEW.review_clicks := false; END IF;
  IF NEW.signups IS NULL THEN NEW.review_signups := false; END IF;
  IF NEW.creator_id IS DISTINCT FROM OLD.creator_id THEN NEW.dub_clicks := NULL; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER booking_result_review BEFORE UPDATE ON campaign_creators
  FOR EACH ROW EXECUTE FUNCTION booking_result_review();

-- Retire auto-attribution immediately if a link or its ownership changes.
-- Never touch operator-entered clicks or creator-level history.
CREATE FUNCTION retire_dub_clicks() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'campaign_creators' THEN
    UPDATE campaign_creators SET dub_clicks = NULL
    WHERE creator_id = NEW.creator_id AND dub_clicks IS NOT NULL;
  ELSE
    UPDATE campaign_creators SET dub_clicks = NULL
    WHERE dub_clicks IS NOT NULL AND creator_id IN (
      SELECT id FROM creators WHERE id = NEW.id OR trim(dub_link_id) = trim(NEW.dub_link_id)
    );
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER booking_link_change AFTER INSERT OR UPDATE OF creator_id ON campaign_creators
  FOR EACH ROW EXECUTE FUNCTION retire_dub_clicks();
CREATE TRIGGER creator_link_change AFTER INSERT OR UPDATE OF dub_link_id ON creators
  FOR EACH ROW EXECUTE FUNCTION retire_dub_clicks();

CREATE TABLE observations (
  source text NOT NULL, scope text NOT NULL, metric text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('daily','snapshot')),
  day date NOT NULL, value numeric NOT NULL CHECK (value >= 0),
  observed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT observation_identity UNIQUE (source, scope, metric, kind, day)
);
CREATE INDEX observations_day ON observations(day);
CREATE TABLE sync_runs (
  id text PRIMARY KEY, source text NOT NULL, scope text NOT NULL,
  status text NOT NULL CHECK (status IN ('success','partial','failed')),
  records integer NOT NULL, finished_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sync_runs_latest ON sync_runs(source, scope, finished_at DESC);
