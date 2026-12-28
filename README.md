# Elevate Pay · Content & Creator Control Centre

Multi-region creator discovery, content intelligence, attribution, and
voice-of-customer (Call Insights) for Elevate Pay — freelancers and remote
workers in emerging markets getting USD accounts.

## Stack

- **App**: Next.js 16 (App Router) on Netlify
- **Database**: Netlify Database (managed Postgres) via Drizzle ORM +
  `@netlify/database`. Netlify injects `NETLIFY_DB_URL` and applies
  `netlify/database/migrations/` on every deploy.
- **Auth**: Signed HTTP-only session cookie (`AUTH_SECRET`) + email allowlist
  (`AUTH_ALLOWED_EMAILS`) + shared password (`AUTH_PASSWORD`)
- **Integrations**: Meta Graph API, Dub, Apify, Metricool (fallback), Claude/Grok

## Getting started

```bash
cp .env.example .env.local
# On Netlify: NETLIFY_DB_URL is injected automatically — no Neon setup.
# Locally: set DATABASE_URL (or NETLIFY_DB_URL) to Postgres.
# Also fill AUTH_SECRET, AUTH_ALLOWED_EMAILS, AUTH_PASSWORD
# plus optional META_ / DUB_ / APIFY_ / Metricool / AI keys

npm install
# Schema + baseline seed ship as Netlify migrations and apply on deploy.
# For Netlify local development, run `netlify database migrations apply`.
# For standalone local Postgres, apply the SQL migrations in filename order.
# Schema push alone omits the attribution triggers and review flags.
npm test
npm run dev
```

Open `/sign-in` with an allowlisted email and the shared password.

## Database (Netlify Database)

1. `@netlify/database` in `package.json` triggers automatic provisioning on deploy.
2. Netlify injects `NETLIFY_DB_URL` (not `NETLIFY_DATABASE_URL`) for production,
   deploy previews, and agent runs.
3. SQL under `netlify/database/migrations/` is applied automatically before the
   deploy goes live — including the full schema and baseline seed
   (`regions`, sample users, 17 Sri Lanka creators, Nov 2026 SL campaign).
4. Local fallback: set `DATABASE_URL` to any Postgres URL. The app client reads
   `getConnectionString()` / `NETLIFY_DB_URL`, then falls back to `DATABASE_URL`.

Legacy hand-written DDL also lives in `drizzle/0001_multi_region_control_centre.sql`
for reference; new schema changes should land as Netlify migrations (or
`npx drizzle-kit generate` into `netlify/database/migrations/`).

## Auth / ops checklist

1. Set auth env vars before the deploy goes live — unauthenticated `/activity`
   and write APIs return 401.
2. Optionally set each region’s `meta_ig_account_id` / `meta_fb_page_id` /
   `meta_ad_account_id` after the baseline seed.
3. Set `CRON_SECRET` — Netlify Scheduled Function
   `netlify/functions/scheduled-sync.mts` posts to `/api/cron/sync` every 6 hours
   with `Authorization: Bearer $CRON_SECRET` (or `x-cron-secret`). Operators can
   also trigger the same job from Overview → Run sync.
4. Optional Meta Ads: `META_ADS_ACCESS_TOKEN` (or reuse `META_ACCESS_TOKEN`) and
   `META_AD_ACCOUNT_ID` (defaults to bloom `771224225062615`).

## Door check-in (`/checkin`)

Separate shared-password gate for event ushers (not the Control Centre email
allowlist). Set `CHECKIN_DOOR_SECRET` and `CHECKIN_IMPORT_TOKEN` in Netlify
(copy from the Cursor Secrets card after generation). Guests live in
`event_guests` (Netlify Database); import CSV/JSON after deploy — guest names
and photos are not committed. Optional `photo_url` / `linkedin_url` columns
(or JSON fields) feed the Gallery face grid; blank `photo_url` on re-import
preserves an existing photo. Ushers can also add a phone photo from Gallery /
List. QR payloads are deep links like `/checkin/c/FD-023`; only a logged-in
usher tapping **Confirm attendance** records a check-in.

## Main surfaces

| Area | Path |
| --- | --- |
| Door check-in (Startup Social) | `/checkin` |
| Growth overview and overdue deliverables | `/`, `/work` |
| Brand content by publication date | `/content` |
| Acquisition funnel (booking results and unique Dub clicks) | `/attribution` |
| Reporting coverage, sync status and trends | `/data-health` |
| Discovery + AI vetting queue | `/discovery` |
| Creators / Campaigns | `/creators`, `/campaigns` |
| Customer Insights | `/calls`, `/digest`, `/engineering`, `/activity` |

## Reporting rollout

After migration, open Data health as an operator. Check the baseline campaign
against agreements. Legacy clicks and positive signup totals may include copied
link counters. They are retained but withheld until verified in the linked
booking's results form. Review each flagged field separately. Do not add Dub
leads or activity-sheet signups to booking totals.

Cards show the number of qualifying bookings. Costs use matched USD spend and
outcomes, including spend for a measured zero. Missing USD values are not
converted at today's rates. Historical comparisons require two complete
periods of observations; snapshots are levels, not daily gains.

## Scheduled / ingest endpoints

- Netlify Scheduled Function `scheduled-sync` — every 6 hours (UTC), background
- `GET|POST /api/cron/sync` — Meta Graph + Meta Ads + Dub + Metricool + Apify
  (`Authorization: Bearer $CRON_SECRET` or `x-cron-secret`; no query secrets)
- `POST /api/ops/sync` — same job, operator session only
- `POST /api/ingest/signups` — signup webhook (`Authorization: Bearer $INGEST_API_KEY` or `x-api-key`)
- `POST /api/ingest/content` — content performance upsert (`posts[]`; same `INGEST_API_KEY`)
- `POST /api/ingest/creators` — creators + campaign spend upsert (`creators[]` / `campaigns[]`; same key)
- `POST /api/checkin/import` — guest list upsert (`guests[]` or CSV with optional `photo_url` / `linkedin_url`; `Authorization: Bearer $CHECKIN_IMPORT_TOKEN` or door session)
- `PATCH /api/checkin/guests/:code/photo` — set guest `photoUrl` / `linkedinUrl` (door session)

Human-in-the-loop only: discovery never auto-sends outreach or spends budget.

## Brand

Navy `#0F0F31`, blue `#3536FD`, tokens in `src/app/globals.css`. The app is
marked `robots: noindex` and serves a disallow-all `robots.txt`.
