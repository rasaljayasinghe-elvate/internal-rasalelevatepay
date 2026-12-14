export default function Loading() {
  return (
    <div role="status" className="space-y-6 motion-safe:animate-pulse">
      <span className="sr-only">Loading page…</span>
      <div className="h-8 w-48 rounded-lg bg-slate-200" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[1, 2, 3, 4].map((id) => (
          <div key={id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="h-3 w-2/3 rounded bg-slate-100" />
            <div className="h-7 w-1/2 rounded bg-slate-200" />
          </div>
        ))}
      </div>
      <div className="h-64 rounded-2xl border border-slate-200 bg-white" />
    </div>
  );
}
