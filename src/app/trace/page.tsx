import Link from "next/link";
import { Suspense } from "react";
import { checkCrustdataContext, checkCyberwaveZone } from "@/lib/adapters/sponsors";
import { supabaseRestSelect } from "@/lib/supabase/admin";

export const instant = false;

async function TraceContent() {
  const [incidentsRes, runsRes, jobsRes, rulesRes, sourcesRes, logsRes] = await Promise.all([
    supabaseRestSelect<{ id: string; title: string; status: string }>(
      "incidents",
      "select=id,title,status&order=created_at.desc&limit=50"
    ),
    supabaseRestSelect<{
      id: string;
      incident_id: string;
      provider: string;
      model_name: string;
      run_purpose: string;
      confidence_score: number | null;
      created_at: string;
    }>(
      "agent_runs",
      "select=id,incident_id,provider,model_name,run_purpose,confidence_score,created_at&order=created_at.desc&limit=30"
    ),
    supabaseRestSelect<{
      id: string;
      incident_id: string;
      provider: string;
      job_type: string;
      status: string;
      attempt_count: number;
      created_at: string;
    }>(
      "research_jobs",
      "select=id,incident_id,provider,job_type,status,attempt_count,created_at&order=created_at.desc&limit=20"
    ),
    supabaseRestSelect<{
      id: string;
      incident_id: string;
      target_url: string | null;
      check_interval_minutes: number;
      is_active: boolean;
      last_checked_at: string | null;
    }>(
      "monitoring_rules",
      "select=id,incident_id,target_url,check_interval_minutes,is_active,last_checked_at&limit=20"
    ),
    supabaseRestSelect<{
      id: string;
      incident_id: string;
      source_type: string;
      domain: string | null;
      title: string | null;
      url: string | null;
    }>("evidence_sources", "select=id,incident_id,source_type,domain,title,url&limit=40"),
    supabaseRestSelect<{
      id: string;
      actor_type: string;
      action: string;
      entity_table: string;
      created_at: string;
    }>(
      "audit_logs",
      "select=id,actor_type,action,entity_table,created_at&order=created_at.desc&limit=30"
    ),
  ]);

  const titleById = new Map(incidentsRes.data.map((i) => [i.id, i.title]));
  const latestTitle = incidentsRes.data[0]?.title ?? "Municipal Utility & Civic Response";
  const [crustdata, cyberwave] = await Promise.all([
    checkCrustdataContext(latestTitle),
    checkCyberwaveZone(latestTitle),
  ]);

  return (
    <main className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200/90 pb-5">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-500">
            Agent Trace &amp; Immutable Ledger
          </p>
          <h1 className="font-editorial mt-1 text-3xl font-medium tracking-tight text-stone-900">
            Reasoning Runs, Jobs &amp; Audit Trail
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-stone-600">
            Full provenance across AI verification runs, Olostep research jobs, monitoring rules,
            guardrail adapters, and immutable PostgreSQL audit events.
          </p>
        </div>

        <Link
          href="/discover"
          className="rounded-full bg-gradient-to-r from-amber-800 to-amber-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:from-amber-900 hover:to-amber-800"
        >
          + Trigger New Verification Run
        </Link>
      </div>

      {/* Adapter & Guardrail Strip */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between font-mono text-[10px]">
            <span className="text-stone-500">SSRF + DNS GUARD</span>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-800">
              ENFORCED
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-stone-600">
            Blocks private IPv4/IPv6, obscured IPs, credentials &amp; internal metadata endpoints.
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between font-mono text-[10px]">
            <span className="text-stone-500">PROOF &amp; HASH LOCK</span>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-800">
              STRICT
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-stone-600">
            Moderator RBAC + SHA-256 anti-duplicate proof check before ticket resolution.
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between font-mono text-[10px]">
            <span className="text-stone-500">CRUSTDATA</span>
            <span className="uppercase text-stone-700">{crustdata.status}</span>
          </div>
          <p className="mt-1.5 text-[11px] text-stone-600 line-clamp-2">{crustdata.note}</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between font-mono text-[10px]">
            <span className="text-stone-500">CYBERWAVE</span>
            <span className="uppercase text-stone-700">{cyberwave.status}</span>
          </div>
          <p className="mt-1.5 text-[11px] text-stone-600 line-clamp-2">{cyberwave.note}</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* AI Agent Runs */}
        <section className="lg:col-span-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <h2 className="text-sm font-semibold text-stone-900">
              AI Reasoning Runs ({runsRes.data.length})
            </h2>
            <span className="font-mono text-[10px] text-stone-400">AGENT_RUNS</span>
          </div>

          {runsRes.data.length === 0 ? (
            <p className="font-mono text-xs text-stone-500">No AI runs recorded yet.</p>
          ) : (
            <div className="divide-y divide-stone-100 text-xs">
              {runsRes.data.map((run) => {
                const pct =
                  run.confidence_score != null
                    ? Math.round(Number(run.confidence_score) * 100)
                    : 0;
                return (
                  <div key={run.id} className="py-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-stone-900 truncate">
                        {titleById.get(run.incident_id) ?? "Civic Incident"}
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-stone-700">
                        {pct}% conf.
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-stone-500">
                      <span>
                        {run.provider} · {run.model_name} · {run.run_purpose}
                      </span>
                      <span>{new Date(run.created_at).toLocaleString()}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Immutable Audit Trail */}
        <section className="lg:col-span-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <h2 className="text-sm font-semibold text-stone-900">
              Immutable Audit Log ({logsRes.data.length})
            </h2>
            <span className="font-mono text-[10px] text-stone-400">AUDIT_LOGS</span>
          </div>

          {logsRes.data.length === 0 ? (
            <p className="font-mono text-xs text-stone-500">No audit events logged yet.</p>
          ) : (
            <div className="divide-y divide-stone-100 text-xs">
              {logsRes.data.map((log) => (
                <div key={log.id} className="py-3 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-medium text-stone-900">{log.action}</span>
                    <span className="rounded-full border border-stone-200 bg-[#FAF9F6] px-2 py-0.5 font-mono text-[9px] uppercase text-stone-700">
                      {log.actor_type}
                    </span>
                  </div>
                  <div className="flex items-center justify-between font-mono text-[10px] text-stone-500">
                    <span>table: {log.entity_table}</span>
                    <span>{new Date(log.created_at).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Research Jobs & Monitoring Rules */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <h2 className="text-sm font-semibold text-stone-900">
              Idempotent Research Jobs ({jobsRes.data.length})
            </h2>
            <span className="font-mono text-[10px] text-stone-400">RESEARCH_JOBS</span>
          </div>
          {jobsRes.data.length === 0 ? (
            <p className="font-mono text-xs text-stone-500">
              Research jobs will log here on next intake run.
            </p>
          ) : (
            <div className="divide-y divide-stone-100 text-xs">
              {jobsRes.data.map((job) => (
                <div key={job.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-stone-900 truncate max-w-[260px]">
                      {titleById.get(job.incident_id) ?? "Hazard Investigation"}
                    </div>
                    <div className="font-mono text-[10px] text-stone-500">
                      {job.provider} · {job.job_type} · attempts: {job.attempt_count}
                    </div>
                  </div>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] uppercase text-emerald-800">
                    {job.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <h2 className="text-sm font-semibold text-stone-900">
              Active Monitoring Rules ({rulesRes.data.length})
            </h2>
            <span className="font-mono text-[10px] text-stone-400">POST /api/monitor</span>
          </div>
          {rulesRes.data.length === 0 ? (
            <p className="font-mono text-xs text-stone-500">
              Submit an incident with a public reference URL to register an automated monitoring rule.
            </p>
          ) : (
            <div className="divide-y divide-stone-100 text-xs">
              {rulesRes.data.map((rule) => (
                <div key={rule.id} className="py-2.5 space-y-1">
                  <div className="font-medium text-stone-900 truncate">
                    {rule.target_url ?? "Monitored source"}
                  </div>
                  <div className="font-mono text-[10px] text-stone-500">
                    interval: {rule.check_interval_minutes}m · last check:{" "}
                    {rule.last_checked_at
                      ? new Date(rule.last_checked_at).toLocaleString()
                      : "Pending"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Corroborated Evidence Sources */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs space-y-3">
        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <h2 className="text-sm font-semibold text-stone-900">
            Corroborated Web Sources ({sourcesRes.data.length})
          </h2>
          <span className="font-mono text-[10px] text-stone-400">EVIDENCE_SOURCES</span>
        </div>

        {sourcesRes.data.length === 0 ? (
          <p className="font-mono text-xs text-stone-500">
            No external web citations recorded yet.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            {sourcesRes.data.map((src) => (
              <div
                key={src.id}
                className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3.5 space-y-1"
              >
                <div className="font-mono text-[10px] text-stone-500">
                  {src.domain ?? "external"} · {src.source_type}
                </div>
                {src.url ? (
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block font-medium text-stone-900 underline underline-offset-4 truncate"
                  >
                    {src.title || src.url}
                  </a>
                ) : (
                  <div className="font-medium text-stone-900 truncate">{src.title}</div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default function TracePage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-stone-200 bg-white p-8 font-mono text-xs text-stone-500">
          Loading Agent Trace &amp; Audit Trail...
        </div>
      }
    >
      <TraceContent />
    </Suspense>
  );
}
