"use client";

import { useRef, useTransition } from "react";
import { compressImageFileToDataUri } from "@/lib/checkin/compress-photo";

export default function PhotoPickerButton({
  code,
  hasPhoto,
  onSaved,
  compact = false,
}: {
  code: string;
  hasPhoto: boolean;
  onSaved: () => void;
  compact?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    startTransition(async () => {
      try {
        const photoUrl = await compressImageFileToDataUri(file);
        const res = await fetch(
          `/api/checkin/guests/${encodeURIComponent(code)}/photo`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ photoUrl }),
          },
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          window.alert(data.error ?? "Could not save photo");
          return;
        }
        onSaved();
      } catch (err) {
        window.alert(err instanceof Error ? err.message : "Photo upload failed");
      }
    });
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={onPick}
      />
      <button
        type="button"
        disabled={pending}
        onClick={(e) => {
          e.stopPropagation();
          inputRef.current?.click();
        }}
        className={
          compact
            ? "rounded-lg border border-white/20 bg-black/40 px-2 py-1 text-[11px] font-semibold text-white/85 backdrop-blur disabled:opacity-50"
            : "min-h-10 rounded-xl border border-white/25 bg-white/10 px-3 text-sm font-semibold text-white/90 disabled:opacity-50"
        }
      >
        {pending ? "Saving…" : hasPhoto ? "Change photo" : "Add photo"}
      </button>
    </>
  );
}
