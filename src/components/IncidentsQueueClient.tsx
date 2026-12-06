"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  approveProposedAction,
  rejectProposedAction,
  submitProofAndResolve,
  type AgentRunRow,
  type EvidenceItemRow,
  type EvidenceSourceRow,
  type IncidentRow,
  type ProposedActionRow,
} from "@/app/incidents/actions";

function PendingButton({
  idleLabel,
  pendingLabel,
  className,
}: {
  idleLabel: string;
  pendingLabel: string;
  className: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? pendingLabel : idleLabel}
    </button>
  );
}

interface IncidentsQueueClientProps {
  incidents: IncidentRow[];
  locationMap: Record<string, string>;
  actions: ProposedActionRow[];
  evidence: EvidenceItemRow[];
  sources: EvidenceSourceRow[];
  runs: AgentRunRow[];
  error: string | null;
}

export function IncidentsQueueClient({
  incidents,
  locationMap,
  actions,
  evidence,
  sources,
  runs,
  error,
}: IncidentsQueueClientProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | "coordinating" | "resolved">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedProvenance, setExpandedProvenance] = useState<Record<string, boolean>>({});

  const counts = useMemo(() => {
    const resolved = incidents.filter((i) => i.status === "resolved").length;
    const coordinating = incidents.filter((i) => i.status !== "resolved").length;
    return { all: incidents.length, coordinating, resolved };
  }, [incidents]);

  const filteredIncidents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return incidents.filter((inc) => {
      if (statusFilter === "resolved" && inc.status !== "resolved") return false;
      if (statusFilter === "coordinating" && inc.status === "resolved") return false;
      if (!q) return true;
      const loc = (locationMap[inc.id] ?? "").toLowerCase();
      return (
        inc.title.toLowerCase().includes(q) ||
        inc.description.toLowerCase().includes(q) ||
        inc.category.toLowerCase().includes(q) ||
        loc.includes(q)
      );
    });
  }, [incidents, locationMap, searchQuery, statusFilter]);

  function toggleProvenance(id: string) {
    setExpandedProvenance((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-800/90 pb-6">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-widest text-amber-400">
            03 / Human Governance & Proof Gate
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Active Community Incidents ({incidents.length})
          </h1>
          <p className="max-w-2xl text-sm text-zinc-400">
            Every ticket is governed by two locks: Human Approval of the AI proposal and verified
            post-remediation Proof of Resolution.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/discover"
            className="rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:from-emerald-400 hover:to-teal-300"
          >
            + Report Incident
          </Link>
          <Link
            href="/dashboard"
            className="rounded-full border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-medium text-zinc-200 transition hover:border-emerald-400 hover:text-emerald-300"
          >
            Command Dashboard
          </Link>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-zinc-800 bg-[#0B101B] p-1">
          {(
            [
              ["all", `All (${counts.all})`],
              ["coordinating", `Active / Gated (${counts.coordinating})`],
              ["resolved", `Verified Resolved (${counts.resolved})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                statusFilter === key
                  ? key === "resolved"
                    ? "bg-emerald-500 text-zinc-950 font-semibold"
                    : key === "coordinating"
                    ? "bg-amber-400 text-zinc-950 font-semibold"
                    : "bg-white text-zinc-950 font-semibold"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filter by title, landmark, or category..."
          className="w-full sm:w-72 rounded-full border border-zinc-800 bg-[#0B101B] px-4 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
        />
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/40 p-4 font-mono text-xs text-rose-200">
          Database query error: {error}
        </div>
      )}

      {filteredIncidents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-[#0B101B] p-10 text-center space-y-3">
          <p className="text-sm font-medium text-zinc-300">
            {incidents.length === 0
              ? "No incidents recorded in PostgreSQL yet."
              : "No incidents match your current filter."}
          </p>
          <Link
            href="/discover"
            className="inline-block rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 px-5 py-2 text-xs font-semibold text-zinc-950 transition hover:from-emerald-400 hover:to-teal-300"
          >
            Submit First Issue on /discover →
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredIncidents.map((incident) => {
            const incidentActions = actions.filter((a) => a.incident_id === incident.id);
            const incidentEvidence = evidence.filter((e) => e.incident_id === incident.id);
            const incidentSources = sources.filter((s) => s.incident_id === incident.id);
            const incidentRuns = runs.filter((r) => r.incident_id === incident.id);

            const hasApprovedAction = incidentActions.some((a) => a.status === "approved");
            const proofItems = incidentEvidence.filter(
              (e) =>
                e.evidence_stage === "proof_of_resolution" &&
                e.verification_status === "corroborated"
            );
            const hasProof = proofItems.length > 0;
            const latestRun = incidentRuns[0];
            const isProvenanceOpen = Boolean(expandedProvenance[incident.id]);

            return (
              <article
                key={incident.id}
                className={`rounded-2xl border bg-[#0B101B] p-6 space-y-5 transition ${
                  incident.status === "resolved"
                    ? "border-emerald-500/30 hover:border-emerald-400/50"
                    : "border-zinc-800 hover:border-amber-500/40"
                }`}
              >
                {/* Top Metadata Row */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      <span className="rounded border border-zinc-700 bg-zinc-950 px-2.5 py-0.5 text-zinc-300">
                        {incident.category.replaceAll("_", " ")}
                      </span>
                      <span
                        className={`rounded px-2.5 py-0.5 uppercase font-semibold border ${
                          incident.status === "resolved"
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                            : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {incident.status}
                      </span>
                      {latestRun && (
                        <span className="rounded border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-sky-300">
                          AI: {latestRun.provider} (
                          {latestRun.confidence_score != null
                            ? `${Math.round(Number(latestRun.confidence_score) * 100)}%`
                            : "N/A"}
                          )
                        </span>
                      )}
                    </div>

                    <h2 className="text-lg font-semibold tracking-tight text-white">
                      {incident.title}
                    </h2>
                    <p className="font-mono text-xs text-zinc-400">
                      LOCATION: {locationMap[incident.id] ?? "Unspecified"}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <span className="font-mono text-[11px] text-zinc-500">
                      {new Date(incident.created_at).toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleProvenance(incident.id)}
                      className="rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 font-mono text-[10px] text-sky-300 transition hover:border-sky-400 hover:bg-sky-500/20 cursor-pointer"
                    >
                      {isProvenanceOpen
                        ? "Hide Evidence & Sources ▲"
                        : `Inspect Evidence (${incidentSources.length} sources) ▼`}
                    </button>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-zinc-300">{incident.description}</p>

                {/* Two-Lock Status Strip */}
                <div className="grid gap-2.5 sm:grid-cols-2 font-mono text-[11px]">
                  <div
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                      hasApprovedAction
                        ? "border-emerald-500/30 bg-emerald-950/25"
                        : "border-amber-500/30 bg-amber-950/20"
                    }`}
                  >
                    <span className="text-zinc-300">LOCK 01 · HUMAN GOVERNANCE GATE</span>
                    <span
                      className={
                        hasApprovedAction ? "text-emerald-300 font-semibold" : "text-amber-300"
                      }
                    >
                      {hasApprovedAction ? "PASSED ✓" : "PENDING APPROVAL"}
                    </span>
                  </div>
                  <div
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                      hasProof
                        ? "border-emerald-500/30 bg-emerald-950/25"
                        : "border-rose-500/25 bg-rose-950/15"
                    }`}
                  >
                    <span className="text-zinc-300">LOCK 02 · PROOF OF RESOLUTION</span>
                    <span className={hasProof ? "text-emerald-300 font-semibold" : "text-rose-300"}>
                      {hasProof ? "VERIFIED ✓" : "LOCKED"}
                    </span>
                  </div>
                </div>

                {/* Expandable Provenance & Sources */}
                {isProvenanceOpen && (
                  <div className="rounded-xl border border-sky-500/25 bg-zinc-950 p-4 space-y-3 text-xs">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-sky-400">
                      Corroborated Web Sources & Extracted Evidence
                    </div>
                    {incidentSources.length === 0 ? (
                      <p className="font-mono text-[11px] text-zinc-500">
                        No external URLs attached to initial report.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {incidentSources.map((src) => (
                          <li
                            key={src.id}
                            className="rounded-lg border border-zinc-800 bg-[#0B101B] p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              {src.url ? (
                                <a
                                  href={src.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="font-medium text-sky-300 underline underline-offset-4"
                                >
                                  {src.title || src.url}
                                </a>
                              ) : (
                                <span className="font-medium text-white">{src.title}</span>
                              )}
                              <span className="font-mono text-[10px] text-zinc-500">
                                {src.domain} · {src.source_type}
                              </span>
                            </div>
                            {src.raw_excerpt && (
                              <p className="mt-1.5 text-[11px] text-zinc-400">{src.raw_excerpt}</p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {/* Proposed Actions (Lock 01) */}
                {incidentActions.map((act) => {
                  const claims = act.action_payload?.extractedClaims ?? [];
                  const contradictions = act.action_payload?.contradictions ?? [];
                  return (
                    <div
                      key={act.id}
                      className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                          <span className="text-sky-300 font-semibold">
                            AI PROPOSAL: {act.action_type}
                          </span>
                          <span
                            className={`rounded border px-2 py-0.5 text-[10px] uppercase ${
                              act.status === "approved"
                                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                                : act.status === "rejected"
                                ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                                : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                            }`}
                          >
                            {act.status}
                          </span>
                        </div>

                        {act.status === "pending_approval" && (
                          <div className="flex flex-wrap items-center gap-2">
                            <form action={approveProposedAction}>
                              <input type="hidden" name="actionId" value={act.id} />
                              <input type="hidden" name="incidentId" value={incident.id} />
                              <PendingButton
                                idleLabel="Approve Action (Human Gate)"
                                pendingLabel="Approving..."
                                className="rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-1.5 text-xs font-semibold text-zinc-950 transition hover:from-emerald-400 hover:to-teal-300 cursor-pointer disabled:opacity-50"
                              />
                            </form>

                            <form action={rejectProposedAction}>
                              <input type="hidden" name="actionId" value={act.id} />
                              <input type="hidden" name="incidentId" value={incident.id} />
                              <input
                                type="hidden"
                                name="reason"
                                value="Rejected at human governance checkpoint"
                              />
                              <PendingButton
                                idleLabel="Reject"
                                pendingLabel="Rejecting..."
                                className="rounded-full border border-rose-500/40 bg-rose-950/30 px-3.5 py-1.5 text-xs font-medium text-rose-300 transition hover:border-rose-400 hover:bg-rose-500/20 cursor-pointer disabled:opacity-50"
                              />
                            </form>
                          </div>
                        )}
                      </div>

                      <p className="text-xs leading-relaxed text-zinc-300">{act.rationale}</p>

                      {(claims.length > 0 || contradictions.length > 0) && (
                        <div className="grid gap-3 border-t border-zinc-900 pt-3 sm:grid-cols-2 text-[11px]">
                          <div>
                            <div className="font-mono text-[10px] uppercase text-emerald-400">
                              Extracted Claims ({claims.length})
                            </div>
                            <ul className="mt-1 space-y-1 text-zinc-400">
                              {claims.slice(0, 3).map((c, i) => (
                                <li key={i}>• {c}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <div className="font-mono text-[10px] uppercase text-amber-400">
                              Contradictions ({contradictions.length})
                            </div>
                            <p className="mt-1 text-zinc-400">
                              {contradictions.length === 0
                                ? "None flagged across available sources."
                                : contradictions.join(" · ")}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Lock 02: Proof of Resolution Attachment or Recorded Proof */}
                {incident.status !== "resolved" ? (
                  <div className="border-t border-zinc-800/80 pt-4">
                    {!hasApprovedAction ? (
                      <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 px-4 py-3 text-xs text-amber-200">
                        <span className="font-mono uppercase text-amber-400">Gate Locked: </span>
                        Approve the AI proposed action above before attaching post-remediation Proof
                        of Resolution.
                      </div>
                    ) : (
                      <form action={submitProofAndResolve} className="space-y-3">
                        <input type="hidden" name="incidentId" value={incident.id} />
                        <input type="hidden" name="currentStatus" value={incident.status} />
                        <input
                          type="hidden"
                          name="hasApprovedAction"
                          value={String(hasApprovedAction)}
                        />
                        <div className="grid gap-3 sm:grid-cols-12">
                          <input
                            type="text"
                            name="proofNotes"
                            required
                            placeholder="Post-remediation inspection note (e.g., Cast-iron grate welded & tested on site)..."
                            className="sm:col-span-7 rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-400 focus:outline-none"
                          />
                          <input
                            type="url"
                            name="proofUrl"
                            placeholder="Optional public proof URL (SSRF checked)"
                            className="sm:col-span-5 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-400 focus:outline-none"
                          />
                        </div>
                        <div className="flex justify-end">
                          <PendingButton
                            idleLabel="Attach Proof & Mark Resolved →"
                            pendingLabel="Recording Proof..."
                            className="rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 px-5 py-2 text-xs font-semibold text-zinc-950 transition hover:from-emerald-400 hover:to-teal-300 cursor-pointer disabled:opacity-50"
                          />
                        </div>
                      </form>
                    )}
                  </div>
                ) : (
                  hasProof && (
                    <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/25 p-4 space-y-1.5">
                      <div className="flex items-center justify-between font-mono text-[11px]">
                        <span className="font-semibold text-emerald-300">
                          ✓ VERIFIED PROOF OF RESOLUTION RECORDED
                        </span>
                        <span className="text-emerald-400/70">IMMUTABLE POSTGRESQL RECORD</span>
                      </div>
                      {proofItems.map((p) => (
                        <div key={p.id} className="text-xs text-emerald-100/90">
                          {(p.extracted_claims ?? []).map((claim, idx) => (
                            <p key={idx}>{claim}</p>
                          ))}
                        </div>
                      ))}
                    </div>
                  )
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
