export type Point = { day: string; value: number };

export function colomboToday(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Colombo" }).format(now);
}

/** Only accept explicit, unambiguous calendar points. Never infer dates by
 * array position, or treat totals, duplicates or hourly buckets as days. */
export function dailyPoints(payload: unknown): Point[] {
  if (!payload || typeof payload !== "object") return [];
  if (!Array.isArray(payload)) {
    const row = payload as Record<string, unknown>;
    const period = row.granularity ?? row.interval ?? row.period;
    if (period != null && !/^(day|daily|1d)$/i.test(String(period))) return [];
    const children = ["values", "data", "timeline", "metrics", "series"].filter((k) => k in row);
    return children.length === 1 ? dailyPoints(row[children[0]]) : [];
  }
  if (payload.length === 1 && payload[0] && typeof payload[0] === "object" && !("value" in payload[0])) {
    return dailyPoints(payload[0]);
  }
  const points: Point[] = [];
  const seen = new Set<string>();
  for (const item of payload) {
    const day = item?.date ?? item?.day;
    const value = item?.value;
    if (
      typeof day !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
      !Number.isFinite(Date.parse(day)) ||
      shiftDay(day, 0) !== day ||
      seen.has(day) ||
      !Number.isSafeInteger(value) ||
      value < 0
    )
      return [];
    seen.add(day);
    points.push({ day, value });
  }
  return points;
}

export function shiftDay(day: string, offset: number) {
  return new Date(Date.parse(day) + offset * 86_400_000).toISOString().slice(0, 10);
}

export function trend(points: Point[], kind: "daily" | "snapshot", days: number, today: string) {
  const byDay = new Map(points.map((p) => [p.day, p.value]));
  function period(end: number) {
    const rows = Array.from({ length: days }, (_, i) => {
      const day = shiftDay(today, end - days + i);
      return { day, value: byDay.get(day) ?? null };
    });
    const covered = rows.filter((r) => r.value != null).length;
    const value =
      covered < days
        ? null
        : kind === "snapshot"
          ? rows[days - 1].value
          : rows.reduce((sum, r) => sum + (r.value ?? 0), 0);
    return { rows, covered, value };
  }
  const current = period(0),
    prior = period(-days);
  const change =
    current.value != null && prior.value != null && prior.value > 0
      ? (100 * (current.value - prior.value)) / prior.value
      : null;
  return { current, prior, change };
}
