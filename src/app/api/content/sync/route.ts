import { NextResponse } from "next/server";
import { getSessionUser } from "@/auth";
import { syncRegionMetaContent } from "@/lib/meta";
import { getSelectedRegionId, listRegions, regionFilterId } from "@/lib/regions";

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "operator") {
    return NextResponse.json({ error: "Only operators can sync content." }, { status: 403 });
  }

  const selected = await getSelectedRegionId();
  const filter = regionFilterId(selected);
  const regions = await listRegions();
  const targets = filter ? regions.filter((r) => r.id === filter) : regions;

  let upserted = 0;
  const errors: string[] = [];
  for (const region of targets) {
    const result = await syncRegionMetaContent(region);
    upserted += result.upserted;
    errors.push(...result.errors);
  }

  return NextResponse.json({ upserted, errors, regions: targets.map((r) => r.code) });
}
