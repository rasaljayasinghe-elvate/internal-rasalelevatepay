import { NextResponse } from "next/server";
import { getSessionUser } from "@/auth";
import { discoverCreatorsForRegion } from "@/lib/apify";
import { getSelectedRegionId, listRegions, regionFilterId, DEFAULT_REGION_ID } from "@/lib/regions";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "operator") {
    return NextResponse.json({ error: "Only operators can run discovery." }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    niches?: string[];
    platforms?: Array<"instagram" | "tiktok" | "youtube">;
    handles?: string[];
    regionId?: string;
  };

  const selected = body.regionId || (await getSelectedRegionId());
  const regionId = regionFilterId(selected) ?? DEFAULT_REGION_ID;
  const regions = await listRegions();
  const region = regions.find((r) => r.id === regionId);
  if (!region) {
    return NextResponse.json({ error: "Region not found. Seed regions first." }, { status: 400 });
  }

  const result = await discoverCreatorsForRegion({
    region,
    niches: body.niches,
    platforms: body.platforms,
    handles: body.handles,
  });

  return NextResponse.json(result);
}
