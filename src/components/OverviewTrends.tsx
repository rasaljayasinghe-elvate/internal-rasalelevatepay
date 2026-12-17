"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TrendPoint } from "@/lib/overview-trends";
import { Panel } from "./Reporting";

export function OverviewTrends({ points }: { points: TrendPoint[] }) {
  const hasMeta = points.some(
    (p) => (p.metaSpend ?? 0) > 0 || (p.metaClicks ?? 0) > 0 || (p.metaLeads ?? 0) > 0,
  );
  const hasCreator = points.some(
    (p) => p.creatorClicks != null || p.signups != null,
  );

  if (!hasMeta && !hasCreator) {
    return (
      <Panel title="Trends" note="Daily spend, clicks, and leads">
        <p className="text-sm text-neutral-500">
          No daily observations yet. Trends appear after the next successful sync.
        </p>
      </Panel>
    );
  }

  const data = points.map((p) => ({
    ...p,
    label: p.day.slice(5),
  }));

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {hasMeta && (
        <Panel title="Meta Ads" note="Daily spend · clicks · leads">
          <Chart
            data={data}
            series={[
              { key: "metaSpend", name: "Spend (USD)", color: "#0f0f31" },
              { key: "metaClicks", name: "Clicks", color: "#3536fd" },
              { key: "metaLeads", name: "Leads", color: "#16a34a" },
            ]}
          />
        </Panel>
      )}
      {hasCreator && (
        <Panel title="Attribution" note="Dub click / lead snapshots (cumulative levels)">
          <Chart
            data={data}
            series={[
              { key: "creatorClicks", name: "Clicks", color: "#3536fd" },
              { key: "signups", name: "Leads", color: "#16a34a" },
            ]}
          />
        </Panel>
      )}
    </div>
  );
}

function Chart({
  data,
  series,
}: {
  data: (TrendPoint & { label: string })[];
  series: { key: keyof TrendPoint; name: string; color: string }[];
}) {
  return (
    <div className="h-56" aria-hidden>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <LineChart data={data} accessibilityLayer={false}>
          <CartesianGrid stroke="#eef0f6" vertical={false} />
          <XAxis
            dataKey="label"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            minTickGap={24}
          />
          <YAxis
            width={40}
            fontSize={11}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          <Tooltip
            labelFormatter={(_, payload) =>
              payload?.[0]?.payload?.day ? String(payload[0].payload.day) : ""
            }
          />
          <Legend />
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.color}
              strokeWidth={2}
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
