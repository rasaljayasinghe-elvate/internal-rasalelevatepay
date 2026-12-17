import { and, asc, eq, gte, lte, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { DateWindow } from "@/lib/date-range";
import { loadMetaAdsDailySeries } from "@/lib/meta-ads";
import { shiftDay } from "@/lib/trends";

export type TrendPoint = {
  day: string;
  creatorClicks: number | null;
  signups: number | null;
  metaSpend: number | null;
  metaClicks: number | null;
  metaLeads: number | null;
};

/**
 * Build a daily series for Overview charts from Meta Ads + Dub/Metricool
 * observations. Missing days stay null so the chart can show gaps.
 */
export async function loadOverviewTrends(window: DateWindow): Promise<TrendPoint[]> {
  const until = window.until;
  const since = window.since ?? shiftDay(until, -89);

  const [metaSeries, dubClicks, signupObs] = await Promise.all([
    loadMetaAdsDailySeries({ since, until }),
    loadObservationSeries({
      source: "Dub",
      metric: "clicks",
      kind: "snapshot",
      since,
      until,
    }),
    loadObservationSeries({
      source: "Dub",
      metric: "leads",
      kind: "snapshot",
      since,
      until,
    }),
  ]);

  const metaByDay = new Map(metaSeries.map((r) => [r.day, r]));
  const clicksByDay = new Map(dubClicks.map((r) => [r.day, r.value]));
  const signupsByDay = new Map(signupObs.map((r) => [r.day, r.value]));

  const days: string[] = [];
  for (let d = since; d <= until; d = shiftDay(d, 1)) days.push(d);

  return days.map((day) => {
    const meta = metaByDay.get(day);
    return {
      day,
      creatorClicks: clicksByDay.get(day) ?? null,
      signups: signupsByDay.get(day) ?? null,
      metaSpend: meta?.spend ?? null,
      metaClicks: meta?.clicks ?? null,
      metaLeads: meta?.leads ?? null,
    };
  });
}

async function loadObservationSeries(input: {
  source: string;
  metric: string;
  kind: "daily" | "snapshot";
  since: string;
  until: string;
}): Promise<{ day: string; value: number }[]> {
  try {
    const o = schema.observations;
    // Sum across scopes for the same source/metric/day (e.g. all Dub links).
    const rows = await db
      .select({
        day: o.day,
        value: sql<string>`coalesce(sum(${o.value}::numeric), 0)`,
      })
      .from(o)
      .where(
        and(
          eq(o.source, input.source),
          eq(o.metric, input.metric),
          eq(o.kind, input.kind),
          gte(o.day, input.since),
          lte(o.day, input.until),
        ),
      )
      .groupBy(o.day)
      .orderBy(asc(o.day));

    return rows.map((r) => ({ day: r.day, value: Number(r.value) }));
  } catch (err) {
    console.error("loadObservationSeries failed:", err);
    return [];
  }
}
