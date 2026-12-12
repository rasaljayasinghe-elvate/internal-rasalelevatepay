# Elevate Pay · Content & Creator Control Centre

Multi-region creator discovery, content intelligence, attribution, and
voice-of-customer (Call Insights) for Elevate Pay — freelancers and remote
workers in emerging markets getting USD accounts.

## Stack

- **App**: Next.js 16 (App Router) on Netlify
- **Database**: Neon Postgres via Drizzle ORM
- **Auth**: Signed HTTP-only session cookie (`AUTH_SECRET`) + email allowlist
  (`AUTH_ALLOWED_EMAILS`) + shared password (`AUTH_PASSWORD`)
- **Integrations**: Meta Graph API, Dub, Apify, Metricool (fallback), Claude/Grok

## Getting started

```bash
cp .env.example .env.local
# fill DATABASE_URL, AUTH_SECRET, AUTH_ALLOWED_EMAILS, AUTH_PASSWORD
# plus optional META_ / DUB_ / APIFY_ / Metricool / AI keys

npm install
npm run db:push    # sync schema (or apply drizzle/0001_multi_region_control_centre.sql)
npm run db:seed    # regions + Nov 2026 SL baseline (no invented signup/click numbers)
npm run dev
```

Open `/sign-in` with an allowlisted email and the shared password.

## Migration steps (existing Neon)

1. Deploy/apply schema: `npm run db:push` (or run `drizzle/0001_multi_region_control_centre.sql`).
2. Set auth env vars before the deploy goes live — unauthenticated `/activity` and write APIs return 401.
3. `npm run db:seed` to upsert the `regions` catalogue and Sri Lanka baseline.
4. Optionally set each region’s `meta_ig_account_id` / `meta_fb_page_id` / `meta_ad_account_id`.
5. Wire cron: `POST /api/cron/sync` with `Authorization: Bearer $CRON_SECRET`.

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

Human-in-the-loop only: discovery never auto-sends outreach or spends budget.

## Brand

Navy `#0F0F31`, blue `#3536FD`, tokens in `src/app/globals.css`. The app is
marked `robots: noindex` and serves a disallow-all `robots.txt`.
