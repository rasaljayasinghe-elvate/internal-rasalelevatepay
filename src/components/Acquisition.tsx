import Link from "next/link";
import { campaignTotals, formatUsd } from "@/lib/campaigns";
import {
  metrics,
  stages,
  type Metric,
  type ReportRow,
} from "@/lib/region-overview";
import { Bars, Panel } from "./Reporting";

export function recordsLink(metric: Metric | "missing", market?: string) {
  const params = new URLSearchParams({ metric });
  if (market) params.set("market", market);
  return `/attribution?${params}#records`;
}

export function Metrics({
  rows,
  keys,
  market,
}: {
  rows: ReportRow[];
  keys: Metric[];
  market?: string;
}) {
  const totals = campaignTotals(rows);
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {keys.map((key) => {
        const metric = metrics[key];
        const count = totals.coverage[key];
        const value = totals[key];
        return (
          <Link
            key={key}
            href={recordsLink(key, market)}
            className="group rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs transition hover:border-brand/60 sm:p-5"
          >
            <div className="flex justify-between gap-1 text-sm font-medium text-neutral-600">
              {metric.label}
              <span aria-hidden className="text-brand">
                ↗
              </span>
            </div>
            <div className="my-3 text-2xl font-semibold tracking-tight tabular-nums wrap-anywhere sm:text-3xl">
              {value == null
                ? "—"
                : key.endsWith("Usd")
                  ? formatUsd(value)
                  : value.toLocaleString("en-US")}
            </div>
            <div className="text-xs text-neutral-500">
              {rows.length
                ? `${count} of ${rows.length} bookings`
                : "No bookings"}
            </div>
            <div
              aria-hidden
              className="mt-3 h-1 overflow-hidden rounded-full bg-brand-50"
            >
              <div
                className="h-full bg-brand"
                style={{
                  width: `${rows.length ? (count / rows.length) * 100 : 0}%`,
                }}
              />
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export function Funnel({
  rows,
  market,
}: {
  rows: ReportRow[];
  market?: string;
}) {
  const totals = campaignTotals(rows);
  const comparable =
    rows.length > 0 &&
    rows.every((b) =>
      stages.every(
        (key, i) =>
          b[key] != null && (!i || b[key] <= (b[stages[i - 1]] ?? -1)),
      ),
    );
  return (
    <Panel
      title="Acquisition funnel"
      note={
        comparable
          ? "Conversion from the previous stage · same bookings"
          : "Reported counts only · stages may cover different bookings"
      }
    >
      <Bars
        rows={stages.map((key, i) => {
          const previous = i ? totals[stages[i - 1]] : null;
          const value = totals[key];
          const rate =
            comparable && previous && value != null
              ? ` · ${((100 * value) / previous).toFixed(1)}%`
              : "";
          return {
            label:
              key === "firstDeposits"
                ? "First deposit"
                : key === "signups"
                  ? "Signups"
                  : metrics[key].label,
            value,
            detail: `${totals.coverage[key]}/${rows.length} bookings${rate}`,
            href: recordsLink(key, market),
          };
        })}
      />
      <p className="mt-4 border-t border-neutral-100 pt-3 text-xs text-neutral-500">
        Funded means a first deposit. A dash means no verified result.
      </p>
    </Panel>
  );
}
