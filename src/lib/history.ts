import { sql } from "drizzle-orm";
import { db, schema } from "./db";

type Source = "Dub" | "Meta" | "Meta Ads" | "Metricool" | "Apify";
type Observation = typeof schema.observations.$inferInsert;

export async function saveHistory(rows: Observation[]) {
  const t = schema.observations;
  for (let i = 0; i < rows.length; i += 500) {
    await db
      .insert(t)
      .values(rows.slice(i, i + 500))
      .onConflictDoUpdate({
        target: [t.source, t.scope, t.metric, t.kind, t.day],
        set: { value: sql`excluded.value`, observedAt: sql`excluded.observed_at` },
      });
  }
}

export function snapshot(source: Source, scope: string, metrics: Record<string, number | null>) {
  const day = new Date().toISOString().slice(0, 10);
  return saveHistory(
    Object.entries(metrics).flatMap(([metric, value]) =>
      value != null && Number.isFinite(value) && value >= 0
        ? [{ source, scope, metric, value, day, kind: "snapshot" as const }]
        : [],
    ),
  );
}

/** Never persist API errors: they can include tokens or customer data. */
export async function trackSync<T>(
  source: Source,
  scope: string,
  run: () => Promise<T>,
  outcome: (result: T) => { records: number; incomplete: boolean },
): Promise<T> {
  let records = 0,
    incomplete = true;
  try {
    const result = await run();
    ({ records, incomplete } = outcome(result));
    return result;
  } finally {
    await db.insert(schema.syncRuns).values({
      id: crypto.randomUUID(),
      source,
      scope,
      records,
      status: !incomplete ? "success" : records ? "partial" : "failed",
    });
  }
}
