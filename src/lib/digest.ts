import { eq, and, between, notInArray } from "drizzle-orm";
import { digestPeriod } from "./customer-insights";
import { SAMPLE_USER_IDS } from "./campaigns";
import { COHORT_LABEL, isCallCohort } from "./activity-sheet";
import { db, schema } from "./db";

export type DigestData = {
  periodStart: string;
  periodEnd: string;
  callsHeld: number;
  userMix: Record<string, number>; // activity -> count of calls
  cohortMix: Record<string, number>; // call list -> count of calls
  stalledByStage: Record<string, number>; // product area -> count of S1/S2 issues
  notableQuotes: { quote: string; severity: string; productArea: string }[];
};

/** R7: pulls the last 7 days of published calls and their approved issues. */
export async function buildWeeklyDigest(): Promise<DigestData> {
  const { start, end } = digestPeriod();

  const calls = await db
    .select({
      id: schema.calls.id,
      userActivityAtCall: schema.calls.userActivityAtCall,
      cohortAtCall: schema.calls.cohortAtCall,
    })
    .from(schema.calls)
    .where(and(
      eq(schema.calls.status, "published"),
      between(schema.calls.callDate, start, end),
      notInArray(schema.calls.userId, SAMPLE_USER_IDS),
    ));

  const userMix: Record<string, number> = {};
  const cohortMix: Record<string, number> = {};
  for (const c of calls) {
    const key = c.userActivityAtCall ?? "unknown";
    userMix[key] = (userMix[key] ?? 0) + 1;
    const list = c.cohortAtCall && isCallCohort(c.cohortAtCall) ? COHORT_LABEL[c.cohortAtCall] : "Untagged";
    cohortMix[list] = (cohortMix[list] ?? 0) + 1;
  }

  const callIds = calls.map((c) => c.id);
  const stalledByStage: Record<string, number> = {};
  const notableQuotes: DigestData["notableQuotes"] = [];

  if (callIds.length > 0) {
    const issues = await db.query.issues.findMany({
      where: (i, { inArray, eq }) => and(inArray(i.callId, callIds), eq(i.reviewStatus, "approved")),
    });

    for (const issue of issues) {
      if (issue.severity === "s1" || issue.severity === "s2") {
        stalledByStage[issue.productArea] = (stalledByStage[issue.productArea] ?? 0) + 1;
      }
      if (issue.severity === "s1") {
        notableQuotes.push({ quote: issue.quote, severity: issue.severity, productArea: issue.productArea });
      }
    }
  }

  return {
    periodStart: start,
    periodEnd: end,
    callsHeld: calls.length,
    userMix,
    cohortMix,
    stalledByStage,
    notableQuotes: notableQuotes.slice(0, 5),
  };
}

export function digestToMarkdown(d: DigestData): string {
  const lines = [
    `# Weekly manager digest`,
    ``,
    `${d.periodStart} to ${d.periodEnd} (UTC, published calls only)`,
    ``,
    `## Calls held and user mix`,
    `${d.callsHeld} ${d.callsHeld === 1 ? "call" : "calls"}.`,
    ...Object.entries(d.userMix).map(([k, v]) => `- ${k}: ${v}`),
    ``,
    `## Call lists`,
    ...Object.entries(d.cohortMix).map(([k, v]) => `- ${k}: ${v}`),
    ``,
    `## S1/S2 issues by product area`,
    ...Object.entries(d.stalledByStage).map(([k, v]) => `- ${k}: ${v}`),
    ``,
    `## Notable quotes`,
    ...d.notableQuotes.map((q) => `> (${q.severity.toUpperCase()}, ${q.productArea}) ${q.quote}`),
    ``,
    `## Recommended decisions`,
    `_Add recommendations before sending._`,
  ];
  return lines.join("\n");
}
