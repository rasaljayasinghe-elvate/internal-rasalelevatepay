-- Elevate Pay verified Meta Page & Instagram business account IDs for Sri Lanka.
-- Only fill when currently null/empty so later manual overrides are preserved.
-- Also extends content_source so Apify ingest can mark source = 'apify'.

DO $$ BEGIN
  ALTER TYPE content_source ADD VALUE IF NOT EXISTS 'apify';
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

UPDATE regions
SET meta_fb_page_id = '103246492650810'
WHERE code = 'SL'
  AND (meta_fb_page_id IS NULL OR TRIM(meta_fb_page_id) = '');

UPDATE regions
SET meta_ig_account_id = '17841464113655817'
WHERE code = 'SL'
  AND (meta_ig_account_id IS NULL OR TRIM(meta_ig_account_id) = '');
