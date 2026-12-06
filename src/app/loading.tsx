export default function Loading() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-64 animate-pulse rounded-full bg-stone-200/80" />
      <div className="h-40 animate-pulse rounded-2xl border border-stone-200 bg-white" />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="h-24 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        <div className="h-24 animate-pulse rounded-2xl border border-stone-200 bg-white" />
        <div className="h-24 animate-pulse rounded-2xl border border-stone-200 bg-white" />
      </div>
    </div>
  );
}
