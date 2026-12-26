"use client";

type Stats = {
  total: number;
  confirmed: number;
  checkedIn: number;
  walkIns: number;
  checkedInConfirmed: number;
};

export default function StatsTab({
  stats,
  onRefresh,
}: {
  stats: Stats | null;
  onRefresh: () => void;
}) {
  if (!stats) {
    return <p className="text-white/50">Loading stats…</p>;
  }

  const rows = [
    {
      label: "Checked in / confirmed",
      value: `${stats.checkedInConfirmed} / ${stats.confirmed}`,
      hint: "Of RSVP yes",
    },
    {
      label: "Checked in / total",
      value: `${stats.checkedIn} / ${stats.total}`,
      hint: "Everyone on the list",
    },
    {
      label: "Walk-ins",
      value: String(stats.walkIns),
      hint: "Added at the door",
    },
  ];

  return (
    <div className="space-y-4 pb-4">
      {rows.map((r) => (
        <div
          key={r.label}
          className="rounded-2xl border border-white/10 bg-white/5 px-5 py-5"
        >
          <p className="text-sm font-medium text-white/50">{r.label}</p>
          <p className="mt-1 text-4xl font-bold tabular-nums tracking-tight">{r.value}</p>
          <p className="mt-1 text-sm text-white/40">{r.hint}</p>
        </div>
      ))}
      <button
        type="button"
        onClick={onRefresh}
        className="w-full rounded-xl border border-white/20 py-3 font-semibold text-white/80"
      >
        Refresh now
      </button>
    </div>
  );
}
