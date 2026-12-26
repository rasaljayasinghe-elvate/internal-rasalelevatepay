-- Door check-in guests for Startup Social: Colombo Chapter.
-- Guest PII is loaded via authenticated import after deploy — not seeded here.

CREATE TABLE IF NOT EXISTS event_guests (
  code text PRIMARY KEY,
  name text NOT NULL,
  company text,
  confirmed boolean NOT NULL DEFAULT false,
  is_walk_in boolean NOT NULL DEFAULT false,
  checked_in_at timestamp,
  checked_in_by text,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS event_guests_name_idx ON event_guests (lower(name));
CREATE INDEX IF NOT EXISTS event_guests_checked_in_at_idx ON event_guests (checked_in_at);
