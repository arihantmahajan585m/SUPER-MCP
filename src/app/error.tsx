"use client";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto max-w-lg py-16 text-center">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-rose-700">
        Workspace exception
      </p>
      <h1 className="font-editorial mt-2 text-3xl font-medium tracking-tight text-stone-900">
        The operator desk hit an unexpected fault.
      </h1>
      <p className="mt-3 text-sm text-stone-600">
        {error.message || "An unknown error occurred while rendering this workspace."}
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 rounded-full bg-stone-950 px-5 py-2 text-xs font-semibold text-white cursor-pointer"
      >
        Retry this view
      </button>
    </main>
  );
}
