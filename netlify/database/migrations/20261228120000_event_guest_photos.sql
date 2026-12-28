-- Guest face photos + LinkedIn for door check-in gallery.
-- photo_url may be an https URL or a compressed data:image/*;base64,... URI.

ALTER TABLE event_guests
  ADD COLUMN IF NOT EXISTS photo_url text,
  ADD COLUMN IF NOT EXISTS linkedin_url text;
