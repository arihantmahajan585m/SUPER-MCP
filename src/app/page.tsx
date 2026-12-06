import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-16 space-y-10">
      <div className="space-y-3 border-b border-zinc-800 pb-8">
        <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
          SUPER-MCP • Community Intelligence & Resolution Platform
        </p>
        <h1 className="text-3xl font-semibold text-zinc-100">
          Evidence-Verified Civic Issue Discovery & Coordination
        </h1>
        <p className="text-sm text-zinc-400 max-w-2xl">
          Discover community hazards, run live AI evidence triage, enforce human-in-the-loop
          approval gates, and require verified Proof of Resolution before closing incidents.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href="/discover"
          className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 hover:border-emerald-600 transition space-y-2"
        >
          <p className="text-xs font-mono text-emerald-400">01 / INTAKE</p>
          <h2 className="text-lg font-semibold text-zinc-100">Discover & Verify</h2>
          <p className="text-xs text-zinc-400">
            Submit a local hazard and trigger live Olostep research + Groq AI reasoning.
          </p>
        </Link>

        <Link
          href="/incidents"
          className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 hover:border-sky-600 transition space-y-2"
        >
          <p className="text-xs font-mono text-sky-400">02 / COORDINATION</p>
          <h2 className="text-lg font-semibold text-zinc-100">Incident Queue</h2>
          <p className="text-xs text-zinc-400">
            Approve AI-recommended actions and attach verified Proof of Resolution.
          </p>
        </Link>

        <Link
          href="/dashboard"
          className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 hover:border-amber-600 transition space-y-2"
        >
          <p className="text-xs font-mono text-amber-400">03 / TELEMETRY</p>
          <h2 className="text-lg font-semibold text-zinc-100">Command Dashboard</h2>
          <p className="text-xs text-zinc-400">
            Monitor live resolution metrics, pending approvals, and immutable audit logs.
          </p>
        </Link>
      </div>
    </main>
  );
}
