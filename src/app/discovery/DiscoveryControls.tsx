"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export default function DiscoveryControls({
  disabled,
  niches,
}: {
  disabled?: boolean;
  niches: string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={disabled || pending}
        onClick={() => {
          setMessage(null);
          startTransition(async () => {
            const res = await fetch("/api/discovery/run", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ niches }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
              setMessage(data.error ?? "Discovery failed");
              return;
            }
            setMessage(`Upserted ${data.upserted ?? 0} candidates`);
            router.refresh();
          });
        }}
        className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-50"
      >
        {pending ? "Running…" : "Run Apify discovery"}
      </button>
      {message && <p className="max-w-xs text-right text-xs text-neutral-500">{message}</p>}
    </div>
  );
}
