import { NextResponse } from "next/server";
import { authorizeCron } from "@/lib/cron-auth";
import { runScheduledSync } from "@/lib/scheduled-sync";

/**
 * Scheduled sync for Meta Graph, Meta Ads, Dub, Metricool, and Apify discovery.
 * Secure with:
 *   Authorization: Bearer $CRON_SECRET
 *   or x-cron-secret: $CRON_SECRET
 *
 * Invoked by the Netlify Scheduled Function in netlify/functions/scheduled-sync.mts
 * (every 6 hours) or manually by operators via POST /api/ops/sync.
 */
export async function POST(req: Request) {
  if (!authorizeCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await runScheduledSync();
  return NextResponse.json(result);
}

export async function GET(req: Request) {
  return POST(req);
}
