"use client";

import { useState, useTransition } from "react";

export default function WalkInTab({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    startTransition(async () => {
      const res = await fetch("/api/checkin/walkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, company: company || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg(data.error ?? "Could not add walk-in");
        return;
      }
      setMsg(`Checked in ${data.guest?.name} (${data.guest?.code})`);
      setName("");
      setCompany("");
      onCreated();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4 pb-4">
      <p className="text-sm text-white/55">
        Creates a guest and checks them in immediately.
      </p>
      <label className="block">
        <span className="text-sm font-medium text-white/70">Name</span>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-2 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3.5 text-lg outline-none focus:border-[#3536FD]"
        />
      </label>
      <label className="block">
        <span className="text-sm font-medium text-white/70">Company (optional)</span>
        <input
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          className="mt-2 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3.5 text-lg outline-none focus:border-[#3536FD]"
        />
      </label>
      {msg && (
        <p className="rounded-xl bg-emerald-500/20 px-3 py-2 text-sm text-emerald-100">{msg}</p>
      )}
      <button
        type="submit"
        disabled={pending || !name.trim()}
        className="w-full rounded-2xl bg-[#3536FD] py-4 text-lg font-bold disabled:opacity-50"
      >
        {pending ? "Saving…" : "Add walk-in & check in"}
      </button>
    </form>
  );
}
