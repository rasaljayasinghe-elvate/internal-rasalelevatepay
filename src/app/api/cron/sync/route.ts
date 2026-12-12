import { NextResponse } from "next/server";
import { discoverCreatorsForRegion } from "@/lib/apify";
import { syncDubAttribution } from "@/lib/dub";
import { syncRegionMetaContent } from "@/lib/meta";
import { listRegions } from "@/lib/regions";

/**
 * Scheduled sync for Meta content, Dub attribution, and Apify discovery.
 * Secure with header: Authorization: Bearer $CRON_SECRET
 * or query: ?secret=$CRON_SECRET
 *
 * Netlify Scheduled Functions / external cron can hit this endpoint.
 */
export async function POST(req: Request) {
  if (!authorizeCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const regions = await listRegions();
  const meta = { upserted: 0, errors: [] as string[] };
  for (const region of regions.filter((r) => r.status === "live" || r.status === "pilot")) {
    const result = await syncRegionMetaContent(region);
    meta.upserted += result.upserted;
    meta.errors.push(...result.errors);
  }

  const dub = await syncDubAttribution();

  const discovery = { upserted: 0, errors: [] as string[] };
  for (const region of regions.filter((r) => r.status === "live" || r.status === "pilot")) {
    const result = await discoverCreatorsForRegion({ region });
    discovery.upserted += result.upserted;
    discovery.errors.push(...result.errors);
  }

  return NextResponse.json({
    ok: true,
    ranAt: new Date().toISOString(),
    meta,
    dub,
    discovery,
  });
}

export async function GET(req: Request) {
  return POST(req);
}

function authorizeCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = req.headers.get("authorization");
  if (header === `Bearer ${secret}`) return true;
  const url = new URL(req.url);
  return url.searchParams.get("secret") === secret;
}
