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
# Locally (optional): apply with `netlify database migrations apply`
# or keep using `npm run db:push` / `npm run db:seed` against DATABASE_URL.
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
3. Wire cron: `POST /api/cron/sync` with `Authorization: Bearer $CRON_SECRET`.

## Main surfaces

| Area | Path |
| --- | --- |
| Multi-region overview | `/` |
| Content Intelligence (Meta + Metricool fallback) | `/content` |
| Attribution funnel (Dub + Activity) | `/attribution` |
| Discovery + AI vetting queue | `/discovery` |
| Creators / Campaigns | `/creators`, `/campaigns` |
| Call Insights (Voice of Customer) | `/calls`, `/digest`, `/engineering`, `/activity` |

## Scheduled / ingest endpoints

- `GET|POST /api/cron/sync` — Meta + Dub + Apify (header `Authorization: Bearer $CRON_SECRET`)
- `POST /api/ingest/signups` — signup webhook (`Authorization: Bearer $INGEST_API_KEY` or `x-api-key`)
- `POST /api/ingest/content` — content performance upsert (`posts[]`; same `INGEST_API_KEY`)
- `POST /api/ingest/creators` — creators + campaign spend upsert (`creators[]` / `campaigns[]`; same key)

Human-in-the-loop only: discovery never auto-sends outreach or spends budget.

## Brand

Navy `#0F0F31`, blue `#3536FD`, tokens in `src/app/globals.css`. The app is
marked `robots: noindex` and serves a disallow-all `robots.txt`.
