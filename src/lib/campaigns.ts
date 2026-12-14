import type { campaignCreators } from "./db/schema";

export const SAMPLE_USER_IDS = ["u_1001", "u_1002", "u_1003"];
export function isSampleUser(id: string) {
  return SAMPLE_USER_IDS.includes(id);
}

type Booking = typeof campaignCreators.$inferSelect;

/** Never join activity imports or Dub leads to manually verified signups. */
export function reportingBooking<T extends Booking>(b: T): T {
  if (b.isSample) {
    return {
      ...b,
      agreedLocal: null,
      agreedUsd: null,
      clicks: null,
      dubClicks: null,
      signups: null,
      kycCompletions: null,
      firstDeposits: null,
      depositedVolumeUsd: null,
    };
  }
  return {
    ...b,
    clicks: (b.reviewClicks ? null : b.clicks) ?? b.dubClicks,
    signups: b.reviewSignups ? null : b.signups,
  };
}

export const DECISION_ORDER = ["buy_now", "test", "rescope", "hold", "skipped"];

export const DECISION_LABEL: Record<string, string> = {
  buy_now: "Buy now",
  test: "Test",
  rescope: "Re-scope",
  hold: "Hold",
  skipped: "Skipped",
};

export const DECISION_STYLE: Record<string, string> = {
  buy_now: "bg-green-100 text-green-800",
  test: "bg-brand-50 text-brand",
  rescope: "bg-amber-100 text-amber-800",
  hold: "bg-neutral-100 text-neutral-700",
  skipped: "bg-neutral-100 text-neutral-500",
};

export const PLATFORM_LABEL: Record<string, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  facebook: "Facebook",
  youtube: "YouTube",
};

export const FIT_LABEL: Record<string, string> = {
  strong: "Strong",
  ok: "OK",
  weak: "Weak",
  unverified: "Unverified",
  none: "None found",
};

export const FIT_STYLE: Record<string, string> = {
  strong: "bg-green-100 text-green-800",
  ok: "bg-brand-50 text-brand",
  weak: "bg-amber-100 text-amber-800",
  unverified: "bg-neutral-100 text-neutral-700",
  none: "bg-neutral-100 text-neutral-400",
};

export const CAMPAIGN_STATUS_LABEL: Record<string, string> = {
  planning: "Planning",
  live: "Live",
  reviewing: "Reviewing",
  closed: "Closed",
};

export const CAMPAIGN_STATUS_STYLE: Record<string, string> = {
  planning: "bg-neutral-100 text-neutral-700",
  live: "bg-green-100 text-green-800",
  reviewing: "bg-amber-100 text-amber-800",
  closed: "bg-neutral-100 text-neutral-500",
};

export const BOOKING_STATUS_LABEL: Record<string, string> = {
  quoted: "Quoted",
  confirmed: "Confirmed",
  done: "Done",
  dropped: "Dropped",
};

export const FORMAT_LABEL: Record<string, string> = {
  reel: "Reel",
  video: "Video",
  story: "Story",
  post: "Post",
};

export const DELIVERABLE_STATUS_LABEL: Record<string, string> = {
  planned: "Planned",
  live: "Live",
  missed: "Missed",
};

export const DELIVERABLE_STATUS_STYLE: Record<string, string> = {
  planned: "bg-neutral-100 text-neutral-700",
  live: "bg-green-100 text-green-800",
  missed: "bg-red-100 text-red-800",
};

export const INVOICE_STATUS_LABEL: Record<string, string> = {
  not_requested: "Not requested",
  requested: "Requested",
  received: "Received",
};

export const INVOICE_STATUS_STYLE: Record<string, string> = {
  not_requested: "bg-neutral-100 text-neutral-700",
  requested: "bg-amber-100 text-amber-800",
  received: "bg-green-100 text-green-800",
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  "": "Unknown",
  unpaid: "Unpaid",
  partially_paid: "Partially paid",
  paid: "Paid",
};

export const PAYMENT_STATUS_STYLE: Record<string, string> = {
  unpaid: "bg-red-100 text-red-800",
  partially_paid: "bg-amber-100 text-amber-800",
  paid: "bg-green-100 text-green-800",
};

type LodgeBooking = {
  isSample?: boolean;
  status: string;
  lodged: boolean;
  briefSent: boolean;
  draftApproved: boolean;
  posted: boolean;
  invoiceStatus: string;
  paymentStatus: string | null;
};

export type LodgeProgress = {
  lodged: number;
  briefSent: number;
  draftApproved: number;
  posted: number;
  invoicesOut: number;
  unpaid: number;
};

/** Counts for creators who have been lodged onto the campaign. */
export function lodgeProgress(bookings: LodgeBooking[]): LodgeProgress {
  const rows = bookings.filter((b) => !b.isSample && b.lodged && b.status !== "dropped");
  return {
    lodged: rows.length,
    briefSent: rows.filter((b) => b.briefSent).length,
    draftApproved: rows.filter((b) => b.draftApproved).length,
    posted: rows.filter((b) => b.posted).length,
    invoicesOut: rows.filter((b) => b.invoiceStatus === "requested").length,
    unpaid: rows.filter((b) => b.paymentStatus !== "paid").length,
  };
}

export function lodgeSummary(progress: LodgeProgress): string | null {
  if (progress.lodged === 0) return null;
  return `${progress.briefSent}/${progress.lodged} briefed · ${progress.posted}/${progress.lodged} posted`;
}

type DeliverableLike = { status: string; views: number | null };
type BookingLike = Booking & {
  deliverables: DeliverableLike[];
};

export type BookingMetrics = {
  spendLocal: number | null;
  spendUsd: number | null;
  /** Alias of spendLocal for existing UI that still says LKR. */
  spendLkr: number | null;
  promised: number;
  live: number;
  missed: number;
  views: number | null;
  costPer1kViews: number | null;
  costPerSignup: number | null;
  costPerSignupUsd: number | null;
  costPerFundedUsd: number | null;
};

export function bookingMetrics(input: BookingLike): BookingMetrics {
  const b = reportingBooking(input);
  const excluded = b.isSample || b.status === "dropped";
  const deliverables = excluded ? [] : b.deliverables;
  const spendLocal = excluded ? null : toNumber(b.agreedLocal);
  const spendUsd = excluded ? null : toNumber(b.agreedUsd);
  const live = deliverables.filter((d) => d.status === "live");
  const views = sumOrNull(live.map((d) => d.views));
  return {
    spendLocal,
    spendUsd,
    spendLkr: spendLocal,
    promised: deliverables.length,
    live: live.length,
    missed: deliverables.filter((d) => d.status === "missed").length,
    views,
    costPer1kViews: spendLocal != null && views ? (spendLocal / views) * 1000 : null,
    costPerSignup: spendLocal != null && b.signups ? spendLocal / b.signups : null,
    costPerSignupUsd: spendUsd != null && b.signups ? spendUsd / b.signups : null,
    costPerFundedUsd: spendUsd != null && b.firstDeposits ? spendUsd / b.firstDeposits : null,
  };
}

export type CampaignTotals = BookingMetrics & {
  coverage: Record<
    | "spendUsd"
    | "clicks"
    | "signups"
    | "kycCompletions"
    | "firstDeposits"
    | "costPerSignupUsd"
    | "costPerFundedUsd",
    number
  >;
  creators: number;
  clicks: number | null;
  signups: number | null;
  kycCompletions: number | null;
  firstDeposits: number | null;
};

/**
 * Dropped bookings are left out of spend, delivery and results. Cost per
 * view and per signup only count the spend of creators who have that
 * result, so one early post isn't divided by the whole campaign budget.
 */
export function campaignTotals(bookings: BookingLike[]): CampaignTotals {
  const active = bookings.filter((b) => !b.isSample && b.status !== "dropped").map(reportingBooking);
  const per = active.map(bookingMetrics);
  const views = sumOrNull(per.map((m) => m.views));
  const signups = sumOrNull(active.map((b) => b.signups));
  const firstDeposits = sumOrNull(active.map((b) => b.firstDeposits));
  function matched(
    spend: "spendLocal" | "spendUsd",
    outcome: "views" | "signups" | "firstDeposits",
    scale = 1,
  ) {
    let amount = 0,
      results = 0,
      count = 0;
    per.forEach((row, i) => {
      const value = outcome === "views" ? row.views : active[i][outcome];
      if (row[spend] == null || value == null) return;
      amount += row[spend];
      results += value;
      count++;
    });
    return { cost: results ? (scale * amount) / results : null, count };
  }
  const signup = matched("spendUsd", "signups");
  const funded = matched("spendUsd", "firstDeposits");
  const spendLocal = sumOrNull(per.map((m) => m.spendLocal));
  const spendUsd = sumOrNull(per.map((m) => m.spendUsd));
  return {
    creators: active.length,
    coverage: {
      spendUsd: per.filter((b) => b.spendUsd != null).length,
      clicks: active.filter((b) => b.clicks != null).length,
      signups: active.filter((b) => b.signups != null).length,
      kycCompletions: active.filter((b) => b.kycCompletions != null).length,
      firstDeposits: active.filter((b) => b.firstDeposits != null).length,
      costPerSignupUsd: signup.count,
      costPerFundedUsd: funded.count,
    },
    spendLocal,
    spendUsd,
    spendLkr: spendLocal,
    promised: per.reduce((n, m) => n + m.promised, 0),
    live: per.reduce((n, m) => n + m.live, 0),
    missed: per.reduce((n, m) => n + m.missed, 0),
    views,
    costPer1kViews: matched("spendLocal", "views", 1000).cost,
    clicks: sumOrNull(active.map((b) => b.clicks)),
    signups,
    kycCompletions: sumOrNull(active.map((b) => b.kycCompletions)),
    firstDeposits,
    costPerSignup: matched("spendLocal", "signups").cost,
    costPerSignupUsd: signup.cost,
    costPerFundedUsd: funded.cost,
  };
}

function toNumber(value: string | number | null | undefined): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Null when every value is missing, so an untracked result shows a dash rather than 0. */
function sumOrNull(values: (number | string | null | undefined)[]): number | null {
  const nums = values.map(toNumber).filter((n): n is number => n != null);
  return nums.length === 0 ? null : nums.reduce((a, b) => a + b, 0);
}

export function dateRange(start: string | null, end: string | null): string {
  if (!start && !end) return "No dates set";
  if (start && end) return `${start} to ${end}`;
  return start ? `From ${start}` : `Until ${end}`;
}

export function formatLkr(value: string | number | null | undefined): string {
  const n = toNumber(value);
  return n == null ? "–" : `LKR ${Math.round(n).toLocaleString("en-US")}`;
}

export function formatUsd(value: string | number | null | undefined): string {
  const n = toNumber(value);
  return n == null ? "–" : `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export function formatCount(value: string | number | null | undefined): string {
  const n = toNumber(value);
  if (n == null) return "–";
  if (n >= 1_000_000) return `${trim(n / 1_000_000)}M`;
  if (n >= 1_000) return `${trim(n / 1_000)}K`;
  return String(n);
}

export function formatPct(value: string | number | null | undefined): string {
  const n = toNumber(value);
  return n == null ? "–" : `${trim(n)}%`;
}

function trim(n: number): string {
  return n.toLocaleString("en-US", { maximumFractionDigits: 1 });
}
