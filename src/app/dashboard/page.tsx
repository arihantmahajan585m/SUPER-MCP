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
    supabaseRestSelect<{
      id: string;
      provider: string;
      confidence_score: number | null;
      created_at: string;
    }>("agent_runs", "select=id,provider,confidence_score,created_at&order=created_at.desc&limit=50"),
    supabaseRestSelect<{ id: string; status: string; action_type: string }>(
      "proposed_actions",
      "select=id,status,action_type&order=created_at.desc&limit=100"
    ),
    supabaseRestSelect<{ id: string; evidence_stage: string; verification_status: string }>(
      "evidence_items",
      "select=id,evidence_stage,verification_status&limit=200"
    ),
    supabaseRestSelect<{ id: string }>(
      "audit_logs",
      "select=id&order=created_at.desc&limit=100"
    ),
  ]);

  const latestIncident = incidentsRes.data[0];
  const latestTitle = latestIncident?.title ?? "Municipal Utility & Civic Response";
  const [crustdata, cyberwave] = await Promise.all([
    checkCrustdataContext(latestTitle),
    checkCyberwaveZone(latestTitle),
  ]);

  const total = incidentsRes.data.length;
  const resolved = incidentsRes.data.filter((i) => i.status === "resolved").length;
  const pendingApprovals = actionsRes.data.filter((a) => a.status === "pending_approval").length;
  const proofCount = evidenceRes.data.filter(
    (e) => e.evidence_stage === "proof_of_resolution" && e.verification_status === "corroborated"
  ).length;

  const latestRun = runsRes.data[0];
  const latestAction = actionsRes.data[0];
  const latestConfidence =
    latestRun?.confidence_score != null
      ? Math.round(Number(latestRun.confidence_score) * 100)
      : null;

  return (
    <main className="grid gap-8 @3xl:grid-cols-12 items-start">
      {/* Left Main Briefing Column (matching reference screenshot) */}
      <section className="@3xl:col-span-7 space-y-6 pt-2">
        <div className="space-y-4">
          <h1 className="font-editorial text-4xl font-medium tracking-tight text-stone-900 sm:text-5xl sm:leading-[1.08]">
            Civic problems get closed without proof.
          </h1>

          <p className="max-w-xl text-sm leading-relaxed text-stone-600">
            Citizen complaints scatter across portals, and automated trackers mark tickets done on
            empty claims. SUPER-MCP is the record of verified reality. It refuses to close any
            incident until public evidence is corroborated, a human approves the action, and
            post-remediation Proof of Resolution is recorded.
          </p>
        </div>

        {/* 3 Crisp KPI Cards */}
        <div className="grid grid-cols-3 gap-3 max-w-xl">
          <div className="rounded-2xl border border-stone-200/90 bg-white px-4 py-4 shadow-2xs">
            <div className="font-editorial text-3xl font-medium text-stone-900">{total}</div>
            <div className="mt-1 text-xs text-stone-500">Incidents tracked</div>
          </div>
          <div className="rounded-2xl border border-stone-200/90 bg-white px-4 py-4 shadow-2xs">
            <div className="font-editorial text-3xl font-medium text-stone-900">
              {pendingApprovals}
            </div>
            <div className="mt-1 text-xs text-stone-500">Pending gates</div>
          </div>
          <div className="rounded-2xl border border-stone-200/90 bg-white px-4 py-4 shadow-2xs">
            <div className="font-editorial text-3xl font-medium text-stone-900">{resolved}</div>
            <div className="mt-1 text-xs text-stone-500">Verified resolved</div>
          </div>
        </div>

        {/* Primary Action Pills */}
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/discover?demo=storm-drain"
            className="rounded-full bg-gradient-to-r from-amber-800 to-amber-700 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:from-amber-900 hover:to-amber-800"
          >
            Load the Sector 14 hazard demo
          </Link>
          <Link
            href="/discover"
            className="rounded-full border border-stone-300 bg-white px-5 py-2.5 text-xs font-medium text-stone-800 transition hover:border-stone-500 hover:text-stone-950"
          >
            Report a custom issue
          </Link>
          <Link
            href="/incidents"
            className="rounded-full border border-stone-200 bg-[#FAF9F6] px-4 py-2.5 text-xs font-medium text-stone-700 transition hover:border-stone-400"
          >
            Open Governance Gate →
          </Link>
          <Link
            href="/reports"
            className="rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900 transition hover:border-emerald-400"
          >
            Public certificates
          </Link>
        </div>

        {/* 4-Step Walkthrough */}
        <ol className="space-y-2 border-t border-stone-200/80 pt-5 text-xs leading-relaxed text-stone-600 max-w-xl">
          <li>
            <span className="font-mono font-semibold text-stone-900 mr-1.5">1.</span>
            Intake & SSRF Guard validate the citizen report and public reference URL.
          </li>
          <li>
            <span className="font-mono font-semibold text-stone-900 mr-1.5">2.</span>
            Olostep searches public notices while AI extracts claims and flags contradictions.
          </li>
          <li>
            <span className="font-mono font-semibold text-stone-900 mr-1.5">3.</span>
            Human Governance Gate halts execution until an operator approves or rejects the action.
          </li>
          <li>
            <span className="font-mono font-semibold text-stone-900 mr-1.5">4.</span>
            Attach post-remediation Proof of Resolution to unlock closure & record in the audit
            ledger.
          </li>
        </ol>
      </section>

      {/* Right Column: IN FORCE · CIVIC TRUTH LEDGER */}
      <aside className="@3xl:col-span-5">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-500">
              IN FORCE · CIVIC TRUTH LEDGER
            </span>
            <Link
              href="/trace"
              className="font-mono text-[10px] text-amber-800 hover:underline underline-offset-4"
            >
              View Trace →
            </Link>
          </div>

          <div className="divide-y divide-stone-100 text-xs">
            <div className="pb-3">
              <div className="text-[11px] text-stone-500">Closure enforcement</div>
              <div className="font-editorial mt-0.5 text-xl font-medium text-stone-900">
                Two-Lock Proof Gate
              </div>
              <p className="mt-0.5 text-[11px] text-stone-500">
                Human approval + corroborated post-fix evidence strictly required.
              </p>
            </div>

            <div className="py-3">
              <div className="text-[11px] text-stone-500">Latest tracked incident</div>
              <div className="font-editorial mt-0.5 text-lg font-medium text-stone-900 truncate">
                {latestIncident ? latestIncident.title : "Awaiting first intake"}
              </div>
              <p className="mt-0.5 text-[11px] text-stone-500">
                {latestIncident
                  ? `Status: ${latestIncident.status} · Category: ${latestIncident.category.replaceAll("_", " ")}`
                  : "Run the Sector 14 demo on Ingest to record the first live incident."}
              </p>
            </div>

            <div className="py-3">
              <div className="text-[11px] text-stone-500">Latest AI reasoning run</div>
              <div className="font-editorial mt-0.5 text-lg font-medium text-stone-900">
                {latestConfidence != null ? `${latestConfidence}% confidence` : "Standby"}
              </div>
              <p className="mt-0.5 text-[11px] text-stone-500">
                {latestRun && latestAction
                  ? `Provider: ${latestRun.provider} · Proposed: ${latestAction.action_type} (${latestAction.status})`
                  : "Groq & Olostep adapters armed for next verification run."}
              </p>
            </div>

            <div className="py-3">
              <div className="text-[11px] text-stone-500">Database & audit ledger</div>
              <div className="font-editorial mt-0.5 text-lg font-medium text-stone-900">
                PostgreSQL ({logsRes.data.length} events)
              </div>
              <p className="mt-0.5 text-[11px] text-stone-500">
                {proofCount} corroborated Proof-of-Resolution artifact(s) persisted.
              </p>
            </div>

            <div className="py-3">
              <div className="text-[11px] text-stone-500">Sponsor telemetry adapters</div>
              <div className="font-editorial mt-0.5 text-lg font-medium text-stone-900">
                Crustdata & Cyberwave
              </div>
              <p className="mt-0.5 text-[11px] text-stone-500">
                Crustdata: {crustdata.status} · Cyberwave: {cyberwave.status}
              </p>
            </div>
          </div>

          {/* Highlight Box matching SCOPED EXCEPTION box in reference screenshot */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-800">
              ZERO-TRUST CLOSURE · NOT AN AUTO-CLOSE
            </div>
            <p className="mt-1 text-xs font-medium text-stone-800">
              AI recommendations stay quarantined until a human decides. Only verified post-fix
              proof unlocks resolved state.
            </p>
          </div>
        </div>
      </aside>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-stone-200 bg-white p-8 font-mono text-xs text-stone-500">
          Loading Command Room & Civic Truth Ledger...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
