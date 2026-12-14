"use client";

export default function Error({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <div role="alert" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <h1 className="text-xl font-bold tracking-tight">This page couldn’t load</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Try again or use the navigation to open another page.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-4 rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-brand-dark"
      >
        Try again
      </button>
    </div>
  );
}
