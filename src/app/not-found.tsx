import Link from "next/link";

export const instant = false;

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg py-16 text-center">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-500">
        404 · Record not found
      </p>
      <h1 className="font-editorial mt-2 text-4xl font-medium tracking-tight text-stone-900">
        This civic record is not in the ledger.
      </h1>
      <p className="mt-3 text-sm text-stone-600">
        The page may have been unpublished, the certificate slug may be incorrect, or the incident
        has not been ingested yet.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/dashboard"
          className="rounded-full bg-stone-950 px-5 py-2 text-xs font-semibold text-white"
        >
          Command Room
        </Link>
        <Link
          href="/reports"
          className="rounded-full border border-stone-300 bg-white px-5 py-2 text-xs font-medium text-stone-800"
        >
          Proof Certificates
        </Link>
      </div>
    </main>
  );
}
