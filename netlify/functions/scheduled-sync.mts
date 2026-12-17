import type { Config } from "@netlify/functions";

/**
 * Netlify Scheduled Function — every 6 hours (UTC).
 * Invokes the Next.js cron route with the shared CRON_SECRET so Meta Graph,
 * Meta Ads, Dub, Metricool, and Apify stay fresh without an external cron.
 *
 * Runs as a background function so the full sync can exceed the 30s
 * scheduled-function limit (background allows up to 15 minutes).
 */
export default async (req: Request) => {
  try {
    const body = (await req.json().catch(() => ({}))) as { next_run?: string };
    if (body.next_run) {
      console.log("scheduled-sync next_run:", body.next_run);
    }
  } catch {
    // Schedule payloads are optional under manual invoke.
  }

  const siteUrl =
    Netlify.env.get("URL") ||
    Netlify.env.get("DEPLOY_PRIME_URL") ||
    process.env.URL ||
    process.env.DEPLOY_PRIME_URL;
  const secret = Netlify.env.get("CRON_SECRET") || process.env.CRON_SECRET;

  if (!siteUrl) {
    console.error("scheduled-sync: site URL is not set");
    return;
  }
  if (!secret) {
    console.error("scheduled-sync: CRON_SECRET is not set");
    return;
  }

  const target = new URL("/api/cron/sync", siteUrl);
  const res = await fetch(target, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "x-cron-secret": secret,
      "Content-Type": "application/json",
    },
  });

  const text = await res.text();
  if (!res.ok) {
    console.error(`scheduled-sync failed ${res.status}: ${text.slice(0, 500)}`);
    return;
  }
  console.log(`scheduled-sync ok ${res.status}: ${text.slice(0, 500)}`);
};

export const config: Config = {
  schedule: "0 */6 * * *",
  background: true,
};
