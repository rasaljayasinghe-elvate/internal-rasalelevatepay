"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export default function ContentSyncButton({ disabled }: { disabled?: boolean }) {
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
            const res = await fetch("/api/content/sync", { method: "POST" });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
              setMessage(data.error ?? "Sync failed");
              return;
            }
            setMessage(data.errors?.length
              ? `Synced ${data.upserted ?? 0} posts with errors. Check Data health.`
              : `Synced ${data.upserted ?? 0} posts`);
            router.refresh();
          });
        }}
        className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-50"
      >
        {pending ? "Syncing…" : "Sync from Meta"}
      </button>
      {message && <p className="text-xs text-neutral-500">{message}</p>}
    </div>
  );
}
