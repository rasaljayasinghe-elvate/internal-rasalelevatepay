import Link from "next/link";
import type { ReactNode } from "react";
import { formatUsd } from "@/lib/campaigns";

export function ReportHeader({
  title,
  note,
  action,
}: {
  title: string;
  note: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-neutral-600">{note}</p>
      </div>
      {action}
    </header>
  );
}

export function Panel({
  title,
  note,
  children,
  action,
}: {
  title: string;
  note?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold tracking-tight">{title}</h2>
          {note && (
            <p className="mt-1 text-xs leading-5 text-neutral-500">{note}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

// The table is the chart: labels and numbers stay available without JS or color.
export function Bars({
  rows,
  usd = false,
}: {
  rows: {
    label: string;
    value: number | null;
    detail?: string;
    href?: string;
  }[];
  usd?: boolean;
}) {
  const max = rows.reduce((m, row) => Math.max(m, row.value ?? 0), 0);
  if (!rows.length)
    return (
      <p className="py-4 text-sm text-neutral-500">
        No records in this selection.
      </p>
    );
  return (
    <table className="w-full text-sm tabular-nums">
      <tbody>
        {rows.map(({ label, value, detail, href }, i) => (
          <tr key={`${i}-${label}`}>
            <th
              scope="row"
              className="w-1/3 py-2 pr-2 text-left font-medium wrap-anywhere"
            >
              {href ? (
                <Link className="hover:text-brand hover:underline" href={href}>
                  {label}
                </Link>
              ) : (
                label
              )}
              {detail && (
                <span className="block text-xs font-normal text-neutral-500">
                  {detail}
                </span>
              )}
            </th>
            <td aria-hidden className="w-1/2">
              <div className="h-3 overflow-hidden rounded-sm bg-brand-50">
                <div
                  className="h-full rounded-sm bg-brand"
                  style={{ width: `${max ? (100 * (value ?? 0)) / max : 0}%` }}
                />
              </div>
            </td>
            <td className="pl-3 text-right font-semibold">
              {value == null ? (
                <span aria-label="Not reported">—</span>
              ) : usd ? (
                formatUsd(value)
              ) : (
                value.toLocaleString("en-US")
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
