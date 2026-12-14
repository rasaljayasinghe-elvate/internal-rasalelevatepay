"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export default function ReviewActions({
  candidateId,
  status,
  approved,
}: {
  candidateId: string;
  status: string;
  approved: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function act(action: string, language?: string) {
    setError(null);
    startTransition(async () => {
      const res = await fetch("/api/discovery/review", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ candidateId, action, language }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Action failed");
        return;
      }
      if (action === "approve" && data.creatorId) {
        router.push(`/creators/${encodeURIComponent(data.creatorId)}`);
      } else {
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col items-end gap-2">
      {!approved && (
        <div className="flex flex-wrap justify-end gap-2">
          {status === "discovered" && (
            <button
              type="button"
              disabled={pending}
              onClick={() => act("score")}
              className="rounded-lg border border-neutral-200 px-2.5 py-1 text-xs font-medium hover:border-brand disabled:opacity-50"
            >
              AI score
            </button>
          )}
          <button
            type="button"
            disabled={pending}
            onClick={() => act("approve")}
            className="rounded-lg bg-green-700 px-2.5 py-1 text-xs font-medium text-white disabled:opacity-50"
          >
            Approve &amp; open profile
          </button>
          {status !== "rejected" && (
            <button
              type="button"
              disabled={pending}
              onClick={() => act("reject")}
              className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 disabled:opacity-50"
            >
              Reject
            </button>
          )}
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-1">
        {(["en", "si", "es", "pt"] as const).map((lang) => (
          <button
            key={lang}
            type="button"
            disabled={pending}
            onClick={() => act("brief", lang)}
            className="rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-medium uppercase text-neutral-700 hover:bg-neutral-200 disabled:opacity-50"
          >
            Brief {lang}
          </button>
        ))}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
