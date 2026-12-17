import { and, eq, inArray, isNull, ne } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { campaignTotals, reportingBooking } from "@/lib/campaigns";
import {
  bookingInRange,
  resolveDateWindow,
  type DateRangeKey,
  type DateWindow,
} from "@/lib/date-range";
import { listRegions } from "@/lib/regions";

export function scopeRegion(
  column:
    | typeof schema.campaigns.regionId
    | typeof schema.creatorCandidates.regionId
    | typeof schema.contentPosts.regionId,
  selected: string,
) {
  if (selected === "all") return undefined;
  return selected === "unassigned" ? isNull(column) : eq(column, selected);
}

export async function pendingReviews(selected: string) {
  const c = schema.creatorCandidates;
  return db.$count(
    c,
    and(
      scopeRegion(c.regionId, selected),
      inArray(c.status, ["discovered", "scored"]),
      isNull(c.promotedCreatorId),
    ),
  );
}

export async function loadRegionOverview(
  selected: string,
  rangeKey: DateRangeKey = "all",
) {
  const window = resolveDateWindow(rangeKey);
  const [regions, campaigns] = await Promise.all([
    listRegions(),
    db.query.campaigns.findMany({
      where: scopeRegion(schema.campaigns.regionId, selected),
      columns: {
        id: true,
        name: true,
        regionId: true,
        startDate: true,
        endDate: true,
        status: true,
      },
      with: {
        bookings: {
          where: and(
            ne(schema.campaignCreators.status, "dropped"),
            eq(schema.campaignCreators.isSample, false),
          ),
          with: { deliverables: true, creator: { columns: { name: true } } },
        },
      },
    }),
  ]);
  const names = new Map(regions.map((r) => [r.id, r.name]));
  const rows = campaigns.flatMap((c) =>
    c.bookings
      .filter((b) =>
        bookingInRange(
          {
            goLiveDate: b.goLiveDate,
            campaignStart: c.startDate,
            campaignEnd: c.endDate,
          },
          window,
        ),
      )
      .map((b) => ({
        ...reportingBooking(b),
        deliverables: b.deliverables,
        creatorName: b.creator.name,
        campaignName: c.name,
        market: c.regionId ? (names.get(c.regionId) ?? c.regionId) : "Unassigned",
        regionKey: c.regionId ?? "unassigned",
        href: `/campaigns/${encodeURIComponent(c.id)}#booking-${encodeURIComponent(b.id)}`,
      })),
  );
  const byMarket = selected === "all";
  const groups = byMarket
    ? regions.map((r) => ({ id: r.id, name: r.name, status: r.status }))
    : campaigns.map((c) => ({ id: c.id, name: c.name, status: "" }));
  if (byMarket && campaigns.some((c) => !c.regionId))
    groups.push({ id: "unassigned", name: "Unassigned", status: "" });
  const breakdown = groups.map((group) => {
    const members = rows.filter(
      (r) => (byMarket ? r.regionKey : r.campaignId) === group.id,
    );
    return {
      ...group,
      ...campaignTotals(members),
      booked: new Set(members.map((b) => b.creatorId)).size,
    };
  });
  return { rows, breakdown, byMarket, window };
}

export type { DateWindow };

export type ReportRow = Awaited<
  ReturnType<typeof loadRegionOverview>
>["rows"][number];
export const metrics = {
  spendUsd: {
    label: "Creator spend",
    has: (b: ReportRow) => b.agreedUsd != null,
  },
  signups: {
    label: "Attributed signups",
    has: (b: ReportRow) => b.signups != null,
  },
  firstDeposits: {
    label: "Funded accounts",
    has: (b: ReportRow) => b.firstDeposits != null,
  },
  costPerFundedUsd: {
    label: "Cost per funded",
    has: (b: ReportRow) => b.agreedUsd != null && b.firstDeposits != null,
  },
  costPerSignupUsd: {
    label: "Cost per signup",
    has: (b: ReportRow) => b.agreedUsd != null && b.signups != null,
  },
  clicks: { label: "Clicks", has: (b: ReportRow) => b.clicks != null },
  kycCompletions: {
    label: "KYC complete",
    has: (b: ReportRow) => b.kycCompletions != null,
  },
};
export type Metric = keyof typeof metrics;
export const stages = [
  "clicks",
  "signups",
  "kycCompletions",
  "firstDeposits",
] as const;
export function missingResults(b: ReportRow) {
  return stages.some((k) => !metrics[k].has(b));
}

export function overdue(
  rows: ReportRow[],
  today = new Date().toISOString().slice(0, 10),
) {
  return rows
    .flatMap((b) =>
      b.deliverables.flatMap((d) =>
        d.status === "planned" && d.dueDate && d.dueDate < today
          ? [
              {
                id: d.id,
                due: d.dueDate,
                task: `${d.platform} ${d.format}`,
                booking: b,
              },
            ]
          : [],
      ),
    )
    .sort((a, b) => a.due.localeCompare(b.due));
}
