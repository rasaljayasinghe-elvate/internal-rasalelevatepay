"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export default function CheckinLoginForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const password = String(fd.get("password") ?? "");
    setError(null);
    startTransition(async () => {
      const res = await fetch("/api/checkin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        setError("That password was rejected. Try again.");
        return;
      }
      router.replace(nextPath);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-4">
      <label className="block">
        <span className="text-sm font-medium text-white/80">Door password</span>
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          autoFocus
          className="mt-2 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3.5 text-lg text-white outline-none placeholder:text-white/30 focus:border-[#3536FD] focus:ring-2 focus:ring-[#3536FD]/40"
          placeholder="Shared usher password"
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-[#3536FD] px-4 py-4 text-lg font-semibold text-white transition hover:bg-[#2324d6] disabled:opacity-50"
      >
        {pending ? "Opening…" : "Enter door check-in"}
      </button>
    </form>
  );
}
