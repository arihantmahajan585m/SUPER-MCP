import Link from "next/link";
import { supabaseRestSelect } from "@/lib/supabase/admin";
import { checkCrustdataContext, checkCyberwaveZone } from "@/lib/adapters/sponsors";

export const instant = false;

export default async function DashboardPage() {
  const [incidentsRes, runsRes, actionsRes, logsRes] = await Promise.all([
    supabaseRestSelect<{ id: string; status: string; title: string; created_at: string }>(
      "incidents",
      "select=id,status,title,created_at&order=created_at.desc&limit=100"
    ),
    supabaseRestSelect<{ id: string; provider: string; confidence_score: number }>(
      "agent_runs",
      "select=id,provider,confidence_score&order=created_at.desc&limit=100"
    ),
    supabaseRestSelect<{ id: string; status: string }>(
      "proposed_actions",
      "select=id,status&limit=100"
    ),
    supabaseRestSelect<{
      id: string;
      actor_type: string;
      action: string;
      entity_table: string;
      created_at: string;
    }>("audit_logs", "select=id,actor_type,action,entity_table,created_at&order=created_at.desc&limit=10"),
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

  return (
    <main className="mx-auto max-w-5xl px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
            SUPER-MCP Live Telemetry
          </p>
          <h1 className="text-2xl font-semibold text-zinc-100 mt-1">
            Community Intelligence Command Dashboard
          </h1>
        </div>
        <div className="flex gap-3">
          <Link
            href="/discover"
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500"
          >
            + New Discovery
          </Link>
          <Link
            href="/incidents"
            className="rounded-lg border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-zinc-900"
          >
            Open Incident Queue
          </Link>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <p className="text-xs text-zinc-400">Total Incidents</p>
          <p className="mt-2 text-3xl font-semibold text-zinc-100">{total}</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <p className="text-xs text-zinc-400">Coordinating</p>
          <p className="mt-2 text-3xl font-semibold text-amber-400">{coordinating}</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <p className="text-xs text-zinc-400">Pending Approvals</p>
          <p className="mt-2 text-3xl font-semibold text-sky-400">{pendingApprovals}</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <p className="text-xs text-zinc-400">Verified Resolved</p>
          <p className="mt-2 text-3xl font-semibold text-emerald-400">{resolved}</p>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-sky-400">CRUSTDATA ENTITY CONTEXT</span>
            <span className="text-zinc-400">{crustdata.status}</span>
          </div>
          <p className="text-xs text-zinc-300">{crustdata.note}</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-amber-400">CYBERWAVE ZONE TELEMETRY</span>
            <span className="text-zinc-400">{cyberwave.status}</span>
          </div>
          <p className="text-xs text-zinc-300">{cyberwave.note}</p>
        </div>
      </section>

      <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-zinc-100">
            Immutable Audit Trail ({logsRes.data.length} recent events)
          </h2>
          <span className="text-xs font-mono text-zinc-400">
            AI Runs Logged: {runsRes.data.length}
          </span>
        </div>

        <div className="divide-y divide-zinc-800 text-xs">
          {logsRes.data.map((log) => (
            <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <span className="font-mono text-emerald-400">{log.action}</span>{" "}
                <span className="text-zinc-400">
                  by {log.actor_type} on {log.entity_table}
                </span>
              </div>
              <span className="font-mono text-zinc-500">
                {new Date(log.created_at).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
