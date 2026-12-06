import Link from "next/link";
import { Suspense } from "react";
import { supabaseRestSelect } from "@/lib/supabase/admin";
import { checkCrustdataContext, checkCyberwaveZone } from "@/lib/adapters/sponsors";

export const instant = false;

async function DashboardContent() {
  const [incidentsRes, runsRes, actionsRes, evidenceRes, logsRes] = await Promise.all([
    supabaseRestSelect<{
      id: string;
      status: string;
      title: string;
      category: string;
      created_at: string;
    }>("incidents", "select=id,status,title,category,created_at&order=created_at.desc&limit=100"),
    supabaseRestSelect<{ id: string; provider: string; confidence_score: number | null }>(
      "agent_runs",
      "select=id,provider,confidence_score&order=created_at.desc&limit=100"
    ),
    supabaseRestSelect<{ id: string; status: string }>(
      "proposed_actions",
      "select=id,status&limit=100"
    ),
    supabaseRestSelect<{ id: string; evidence_stage: string; verification_status: string }>(
      "evidence_items",
      "select=id,evidence_stage,verification_status&limit=200"
    ),
    supabaseRestSelect<{
      id: string;
      actor_type: string;
      action: string;
      entity_table: string;
      created_at: string;
    }>("audit_logs", "select=id,actor_type,action,entity_table,created_at&order=created_at.desc&limit=12"),
  ]);

  const latestTitle = incidentsRes.data[0]?.title ?? "Municipal Utility & Civic Response";
  const [crustdata, cyberwave] = await Promise.all([
    checkCrustdataContext(latestTitle),
    checkCyberwaveZone(latestTitle),
  ]);

  const total = incidentsRes.data.length;
  const coordinating = incidentsRes.data.filter((i) => i.status === "coordinating").length;
  const resolved = incidentsRes.data.filter((i) => i.status === "resolved").length;
  const pendingApprovals = actionsRes.data.filter((a) => a.status === "pending_approval").length;
  const proofCount = evidenceRes.data.filter(
    (e) => e.evidence_stage === "proof_of_resolution" && e.verification_status === "corroborated"
  ).length;

  const validScores = runsRes.data
    .map((r) => (typeof r.confidence_score === "number" ? r.confidence_score : Number(r.confidence_score)))
    .filter((n) => Number.isFinite(n) && n > 0);
  const avgConfidence =
    validScores.length > 0
      ? Math.round((validScores.reduce((a, b) => a + b, 0) / validScores.length) * 100)
      : 0;

  const categoryMap = new Map<string, number>();
  for (const inc of incidentsRes.data) {
    categoryMap.set(inc.category, (categoryMap.get(inc.category) ?? 0) + 1);
  }
  const categoryBreakdown = Array.from(categoryMap.entries()).sort((a, b) => b[1] - a[1]);

  return (
    <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-800/90 pb-6">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-widest text-emerald-400">
            01 / Command & Live Telemetry
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Community Intelligence Command Center
          </h1>
          <p className="max-w-2xl text-sm text-zinc-400">
            Real-time oversight of civic incident verification, pending human governance gates,
            and immutable Proof-of-Resolution closures.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/discover"
            className="rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 px-5 py-2 text-xs font-semibold text-zinc-950 shadow-sm transition hover:from-emerald-400 hover:to-teal-300"
          >
            + Report & Verify Hazard
          </Link>
          <Link
            href="/incidents"
            className="rounded-full border border-amber-500/40 bg-amber-500/10 px-5 py-2 text-xs font-medium text-amber-300 transition hover:border-amber-400 hover:bg-amber-500/20"
          >
            Governance Queue ({pendingApprovals} pending)
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-2xl border border-zinc-800 bg-[#0B101B] p-5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            Total Incidents
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold text-white">{total}</p>
        </div>
        <div className="rounded-2xl border border-amber-500/25 bg-[#0B101B] p-5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-amber-400/90">
            Coordinating
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold text-amber-300">{coordinating}</p>
        </div>
        <div className="rounded-2xl border border-sky-500/25 bg-[#0B101B] p-5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-sky-400/90">
            Pending Human Gates
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold text-sky-300">{pendingApprovals}</p>
        </div>
        <div className="rounded-2xl border border-emerald-500/25 bg-[#0B101B] p-5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-400/90">
            Verified Resolved
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold text-emerald-300">{resolved}</p>
        </div>
        <div className="col-span-2 lg:col-span-1 rounded-2xl border border-teal-400/35 bg-gradient-to-br from-emerald-950/50 to-[#0B101B] p-5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-teal-300">
            Proof Artifacts
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold text-teal-200">{proofCount}</p>
        </div>
      </section>

      {/* End-to-End Proof Workflow */}
      <section className="rounded-2xl border border-zinc-800 bg-[#0B101B] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-zinc-800/80">
          <h2 className="font-mono text-xs uppercase tracking-wider text-zinc-200">
            End-to-End Proof Workflow
          </h2>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] text-emerald-300">
            0% Unverified Closures Permitted
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
          <Link
            href="/discover"
            className="group rounded-xl border border-sky-500/25 bg-zinc-950/80 p-4 transition hover:border-sky-400"
          >
            <div className="flex items-center justify-between font-mono text-[11px] text-sky-400">
              <span>STEP 01</span>
              <span className="group-hover:translate-x-0.5 transition">GO →</span>
            </div>
            <div className="mt-1.5 font-semibold text-white">Submit & Corroborate</div>
            <p className="mt-1 text-zinc-400">
              Run SSRF check, Olostep search/scrape, and AI contradiction critic on a hazard.
            </p>
          </Link>

          <Link
            href="/incidents"
            className="group rounded-xl border border-amber-500/25 bg-zinc-950/80 p-4 transition hover:border-amber-400"
          >
            <div className="flex items-center justify-between font-mono text-[11px] text-amber-400">
              <span>STEP 02</span>
              <span className="group-hover:translate-x-0.5 transition">GO →</span>
            </div>
            <div className="mt-1.5 font-semibold text-white">Pass Human Governance Gate</div>
            <p className="mt-1 text-zinc-400">
              Review AI claims and explicitly Approve or Reject the proposed coordination action.
            </p>
          </Link>

          <Link
            href="/incidents"
            className="group rounded-xl border border-emerald-500/25 bg-zinc-950/80 p-4 transition hover:border-emerald-400"
          >
            <div className="flex items-center justify-between font-mono text-[11px] text-emerald-400">
              <span>STEP 03</span>
              <span className="group-hover:translate-x-0.5 transition">GO →</span>
            </div>
            <div className="mt-1.5 font-semibold text-white">Attach Proof & Resolve</div>
            <p className="mt-1 text-zinc-400">
              Unlock closure only by recording post-remediation inspection notes or public proof.
            </p>
          </Link>
        </div>
      </section>

      {/* Telemetry + Guardrails Grid */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Category Distribution */}
        <div className="lg:col-span-6 rounded-2xl border border-zinc-800 bg-[#0B101B] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Hazard Category Distribution</h2>
            <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 font-mono text-[10px] text-sky-300">
              AVG AI CONFIDENCE: {avgConfidence}%
            </span>
          </div>

          {categoryBreakdown.length === 0 ? (
            <p className="font-mono text-xs text-zinc-500">No incidents logged yet.</p>
          ) : (
            <div className="space-y-3">
              {categoryBreakdown.map(([cat, count]) => {
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                return (
                  <div key={cat} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between font-mono">
                      <span className="text-zinc-200">{cat.replaceAll("_", " ")}</span>
                      <span className="text-emerald-300">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-900">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Guardrails & Sponsor Adapters */}
        <div className="lg:col-span-6 rounded-2xl border border-zinc-800 bg-[#0B101B] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Security & Adapter Matrix</h2>
            <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-0.5 font-mono text-[10px] text-violet-300">
              {runsRes.data.length} AI RUNS LOGGED
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-emerald-500/20 bg-zinc-950/80 p-3.5">
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="text-zinc-300">SSRF URL GUARD</span>
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">
                  ENFORCED
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-zinc-400">
                Blocks private IPv4, loopback, non-standard ports & metadata endpoints.
              </p>
            </div>

            <div className="rounded-xl border border-amber-500/20 bg-zinc-950/80 p-3.5">
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="text-zinc-300">PROOF-OF-RESOLUTION</span>
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300">
                  STRICT LOCK
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-zinc-400">
                Requires approved human gate + corroborated post-fix evidence.
              </p>
            </div>

            <div className="rounded-xl border border-sky-500/20 bg-zinc-950/80 p-3.5">
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="text-sky-300">CRUSTDATA CONTEXT</span>
                <span className="uppercase text-zinc-300">{crustdata.status}</span>
              </div>
              <p className="mt-1.5 text-[11px] text-zinc-400 line-clamp-2">{crustdata.note}</p>
            </div>

            <div className="rounded-xl border border-violet-500/20 bg-zinc-950/80 p-3.5">
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="text-violet-300">CYBERWAVE ZONE</span>
                <span className="uppercase text-zinc-300">{cyberwave.status}</span>
              </div>
              <p className="mt-1.5 text-[11px] text-zinc-400 line-clamp-2">{cyberwave.note}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Immutable Audit Trail */}
      <section className="rounded-2xl border border-zinc-800 bg-[#0B101B] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">
            Immutable Audit Trail ({logsRes.data.length} recent events)
          </h2>
          <span className="font-mono text-[11px] text-emerald-400/80">POSTGRESQL AUDIT_LOGS</span>
        </div>

        {logsRes.data.length === 0 ? (
          <p className="font-mono text-xs text-zinc-500">
            No audit events recorded yet. Submit an incident on /discover to initialize the ledger.
          </p>
        ) : (
          <div className="divide-y divide-zinc-800/80 text-xs">
            {logsRes.data.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[10px] uppercase border ${
                      log.actor_type === "human_operator"
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                        : "border-sky-500/30 bg-sky-500/10 text-sky-300"
                    }`}
                  >
                    {log.actor_type}
                  </span>
                  <span className="font-mono font-medium text-white">{log.action}</span>
                  <span className="font-mono text-[11px] text-zinc-400">
                    on {log.entity_table}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-zinc-500">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
          <div className="rounded-2xl border border-zinc-800 bg-[#0B101B] p-8 font-mono text-xs text-emerald-300">
            Loading Command Center telemetry...
          </div>
        </main>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
