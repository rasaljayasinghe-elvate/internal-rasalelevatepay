import { count, sql } from "drizzle-orm";
import { db, schema } from "./db";

export type ReviewQueue = "review" | "publish" | "published";

/**
 * A call can be published once every extracted issue is approved or rejected.
 * Drafts with nothing left to decide are the actual publish queue. The
 * `reviewed` status exists on the enum but nothing writes it.
 */
export function reviewQueue(status: string, pendingIssues: number, issueCount: number): ReviewQueue {
  if (status === "published") return "published";
  if (issueCount > 0 && pendingIssues === 0) return "publish";
  return "review";
}

export async function loadIssueCounts(): Promise<Map<string, { pending: number; total: number }>> {
  const rows = await db
    .select({
      callId: schema.issues.callId,
      pending: sql<string>`count(*) filter (where ${schema.issues.reviewStatus} = 'pending')`,
      total: count(),
    })
    .from(schema.issues)
    .groupBy(schema.issues.callId);

  return new Map(
    rows.map((row) => [
      row.callId,
      { pending: Number(row.pending), total: Number(row.total) },
    ]),
  );
}
