"use client";

import { useState } from "react";

export default function DigestEditor({ initialMarkdown }: { initialMarkdown: string }) {
  const [markdown, setMarkdown] = useState(initialMarkdown);
  const [status, setStatus] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(markdown);
      setStatus("Copied to clipboard.");
    } catch {
      setStatus("Clipboard unavailable. Select the text and copy it manually.");
    }
  }

  return (
    <div className="mt-4">
      <label htmlFor="digest" className="mb-2 block text-sm">
        Edit this copy before sharing. Changes aren’t saved or sent.
      </label>
      <textarea
        id="digest"
        value={markdown}
        onChange={(e) => { setMarkdown(e.target.value); setStatus(""); }}
        rows={20}
        className="w-full rounded-lg border border-neutral-300 bg-white p-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand-100 font-mono text-sm"
      />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button
          onClick={copy}
          className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-brand-dark"
        >
          Copy markdown
        </button>
        <span role="status" className="text-sm text-neutral-600">{status}</span>
      </div>
    </div>
  );
}
