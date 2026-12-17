import { desc } from "drizzle-orm";
import { apifyConfig } from "@/lib/apify";
import { db, schema } from "@/lib/db";
import { dubConfig } from "@/lib/dub";
import { metaConfig } from "@/lib/meta";
import { metaAdsConfig } from "@/lib/meta-ads";
import { metricoolConfig } from "@/lib/metricool";

export type SyncSourceStatus = {
  name: string;
  ready: boolean;
  status: "success" | "partial" | "failed" | "never";
  /** ISO timestamp — string so RSC → client serialization stays stable. */
  finishedAt: string | null;
  records: number;
  scope: string | null;
};

const SOURCES = [
  { name: "Meta Graph", match: (s: string) => s === "Meta", ready: () => metaConfig().configured },
  {
    name: "Meta Ads",
    match: (s: string) => s === "Meta Ads",
    ready: () => metaAdsConfig().configured,
  },
  { name: "Dub", match: (s: string) => s === "Dub", ready: () => dubConfig().configured },
  { name: "Apify", match: (s: string) => s === "Apify", ready: () => apifyConfig().configured },
  {
    name: "Metricool",
    match: (s: string) => s === "Metricool",
    ready: () => metricoolConfig().configured,
  },
] as const;

export async function loadSyncStatus(): Promise<SyncSourceStatus[]> {
  const latest = await db
    .selectDistinctOn([schema.syncRuns.source])
    .from(schema.syncRuns)
    .orderBy(schema.syncRuns.source, desc(schema.syncRuns.finishedAt));

  return SOURCES.map((source) => {
    const runs = latest.filter((r) => source.match(r.source));
    const best = runs.sort(
      (a, b) => b.finishedAt.getTime() - a.finishedAt.getTime(),
    )[0];
    return {
      name: source.name,
      ready: source.ready(),
      status: best?.status ?? "never",
      finishedAt: best?.finishedAt?.toISOString() ?? null,
      records: best?.records ?? 0,
      scope: best?.scope ?? null,
    };
  });
}
