"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

type RegionOption = { id: string; code: string; name: string; status: string };

export default function RegionSwitcher({
  regions,
  selected,
}: {
  regions: RegionOption[];
  selected: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <label className="flex items-center gap-1.5 text-xs text-neutral-500">
      <span className="hidden lg:inline">Region</span>
      <select
        value={selected}
        disabled={pending}
        onChange={(e) => {
          const value = e.target.value;
          startTransition(async () => {
            await fetch("/api/region", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ regionId: value }),
            });
            router.refresh();
          });
        }}
        className="max-w-[9.5rem] rounded-md border border-neutral-200 bg-white px-2 py-1 text-sm text-navy outline-none focus:border-brand disabled:opacity-60"
      >
        <option value="all">All Regions</option>
        {regions.map((r) => (
          <option key={r.id} value={r.id}>
            {r.code} · {r.name}
          </option>
        ))}
      </select>
    </label>
  );
}
