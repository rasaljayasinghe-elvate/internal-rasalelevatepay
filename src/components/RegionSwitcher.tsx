"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import ShellIcon from "./ShellIcon";

type RegionOption = { id: string; name: string };
const scopedPages = new Set([
  "/", "/work", "/attribution", "/creators", "/campaigns", "/content", "/discovery",
]);

export default function RegionSwitcher({
  regions,
  selected,
}: {
  regions: RegionOption[];
  selected: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  if (!scopedPages.has(pathname)) return null;

  function switchRegion(regionId: string) {
    setFailed(false);
    startTransition(async () => {
      try {
        const response = await fetch("/api/region", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ regionId }),
        });
        if (!response.ok || response.redirected) {
          setFailed(true);
          return;
        }
        startTransition(() => router.refresh());
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <div className="relative ml-auto flex shrink-0 items-center">
      <ShellIcon name="globe" className="pointer-events-none absolute left-3 size-4 text-slate-500" />
      <select
        aria-label="Region"
        value={selected}
        disabled={pending}
        onChange={(event) => switchRegion(event.target.value)}
        className="h-10 appearance-none rounded-lg border border-slate-200 bg-white pr-8 pl-9 text-[13px] font-medium shadow-xs hover:border-slate-300 disabled:opacity-60 sm:h-9"
      >
        <option value="all">All regions</option>
        {regions.map((r) => (
          <option key={r.id} value={r.id}>{r.name}</option>
        ))}
        <option value="unassigned">Unassigned</option>
      </select>
      <ShellIcon name="down" className="pointer-events-none absolute right-2.5 size-4 text-slate-500" />
      {pending && <span role="status" className="sr-only">Updating region…</span>}
      {failed && (
        <div role="alert" className="absolute top-full right-0 mt-2 flex w-60 items-center rounded-lg border border-red-200 bg-white p-3 text-sm text-red-800 shadow-lg">
          Couldn’t change region. Please try again.
          <button aria-label="Dismiss" onClick={() => setFailed(false)} className="p-2"><ShellIcon name="close" /></button>
        </div>
      )}
    </div>
  );
}
