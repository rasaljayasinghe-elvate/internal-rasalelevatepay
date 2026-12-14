"use client";

import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export function WeeklyChart({
  weeks,
}: {
  weeks: { week: string; posts: number }[];
}) {
  if (!weeks.length)
    return <p className="text-sm text-neutral-500">No dated posts to chart.</p>;
  return (
    <>
      <div className="h-56 overflow-hidden" aria-hidden>
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart data={weeks} accessibilityLayer={false}>
            <XAxis
              dataKey="week"
              tickFormatter={(day) => day.slice(5)}
              fontSize={11}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              width={36}
              allowDecimals={false}
              fontSize={11}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              labelFormatter={(day) => `Week of ${day}`}
              cursor={{ fill: "#eeeeff" }}
            />
            <Bar
              dataKey="posts"
              name="Posts"
              fill="#3536fd"
              radius={[5, 5, 0, 0]}
              maxBarSize={42}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="text-xs">
        <summary className="cursor-pointer font-medium text-brand">
          Weekly counts
        </summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr>
              <th>Week starting</th>
              <th>Posts</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.week}>
                <td>{w.week}</td>
                <td>{w.posts}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
