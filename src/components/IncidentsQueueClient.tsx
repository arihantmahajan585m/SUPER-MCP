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
    <main className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200/90 pb-5">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-500">
            Governance Gate · Stages 04–06
          </p>
          <h1 className="font-editorial mt-1 text-3xl font-medium tracking-tight text-stone-900">
            Human Approval & Proof Queue ({incidents.length})
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-stone-600">
            Every ticket is governed by two locks: explicit Human Approval of the AI recommendation
            and verified post-remediation Proof of Resolution.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/discover"
            className="rounded-full bg-gradient-to-r from-amber-800 to-amber-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:from-amber-900 hover:to-amber-800"
          >
            + Report Incident
          </Link>
          <Link
            href="/board"
            className="rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-800 transition hover:border-stone-500"
          >
            Tracker Board
          </Link>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-stone-200 bg-white p-1 shadow-2xs">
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
                  ? "bg-stone-950 text-white"
                  : "text-stone-600 hover:text-stone-950"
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
          className="w-full sm:w-72 rounded-full border border-stone-200 bg-white px-4 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:outline-none"
        />
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 font-mono text-xs text-rose-900">
          Database query error: {error}
        </div>
      )}

      {filteredIncidents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center space-y-3">
          <p className="text-sm font-medium text-stone-700">
            {incidents.length === 0
              ? "No incidents recorded in PostgreSQL yet."
              : "No incidents match your current filter."}
          </p>
          <Link
            href="/discover?demo=storm-drain"
            className="inline-block rounded-full bg-gradient-to-r from-amber-800 to-amber-700 px-5 py-2 text-xs font-semibold text-white transition hover:from-amber-900 hover:to-amber-800"
          >
            Load Sample Hazard on Ingest →
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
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
                className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs space-y-4"
              >
                {/* Top Metadata Row */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                      <span className="rounded-full border border-stone-200 bg-[#FAF9F6] px-2.5 py-0.5 text-stone-700">
                        {incident.category.replaceAll("_", " ")}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 uppercase font-semibold border ${
                          incident.status === "resolved"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-amber-200 bg-amber-50 text-amber-800"
                        }`}
                      >
                        {incident.status}
                      </span>
                      {latestRun && (
                        <span className="rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-stone-600">
                          AI: {latestRun.provider} (
                          {latestRun.confidence_score != null
                            ? `${Math.round(Number(latestRun.confidence_score) * 100)}%`
                            : "N/A"}
                          )
                        </span>
                      )}
                    </div>

                    <h2 className="font-editorial text-xl font-medium tracking-tight text-stone-900">
                      {incident.title}
                    </h2>
                    <p className="font-mono text-[11px] text-stone-500">
                      LOCATION: {locationMap[incident.id] ?? "Unspecified"}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <span className="font-mono text-[11px] text-stone-400">
                      {new Date(incident.created_at).toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleProvenance(incident.id)}
                      className="rounded-full border border-stone-200 bg-[#FAF9F6] px-3 py-1 font-mono text-[10px] text-stone-700 transition hover:border-stone-400 cursor-pointer"
                    >
                      {isProvenanceOpen
                        ? "Hide Evidence & Sources ▲"
                        : `Inspect Evidence (${incidentSources.length} sources) ▼`}
                    </button>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-stone-600">{incident.description}</p>

                {/* Two-Lock Status Strip */}
                <div className="grid gap-2.5 sm:grid-cols-2 font-mono text-[11px]">
                  <div
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2 ${
                      hasApprovedAction
                        ? "border-emerald-200 bg-emerald-50/70"
                        : "border-stone-200 bg-[#FAF9F6]"
                    }`}
                  >
                    <span className="text-stone-600">LOCK 01 · HUMAN GATE</span>
                    <span
                      className={
                        hasApprovedAction ? "text-emerald-800 font-semibold" : "text-stone-500"
                      }
                    >
                      {hasApprovedAction ? "PASSED ✓" : "PENDING APPROVAL"}
                    </span>
                  </div>
                  <div
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2 ${
                      hasProof
                        ? "border-emerald-200 bg-emerald-50/70"
                        : "border-stone-200 bg-[#FAF9F6]"
                    }`}
                  >
                    <span className="text-stone-600">LOCK 02 · PROOF OF RESOLUTION</span>
                    <span
                      className={hasProof ? "text-emerald-800 font-semibold" : "text-stone-500"}
                    >
                      {hasProof ? "VERIFIED ✓" : "LOCKED"}
                    </span>
                  </div>
                </div>

                {/* Expandable Provenance */}
                {isProvenanceOpen && (
                  <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-4 space-y-2.5 text-xs">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                      Corroborated Web Sources
                    </div>
                    {incidentSources.length === 0 ? (
                      <p className="font-mono text-[11px] text-stone-500">
                        No external URLs attached to initial report.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {incidentSources.map((src) => (
                          <li
                            key={src.id}
                            className="rounded-lg border border-stone-200 bg-white p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              {src.url ? (
                                <a
                                  href={src.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="font-medium text-stone-900 underline underline-offset-4"
                                >
                                  {src.title || src.url}
                                </a>
                              ) : (
                                <span className="font-medium text-stone-900">{src.title}</span>
                              )}
                              <span className="font-mono text-[10px] text-stone-400">
                                {src.domain} · {src.source_type}
                              </span>
                            </div>
                            {src.raw_excerpt && (
                              <p className="mt-1 text-[11px] text-stone-600">{src.raw_excerpt}</p>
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
                      className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                          <span className="font-semibold text-stone-900">
                            AI PROPOSAL: {act.action_type}
                          </span>
                          <span className="rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-[10px] uppercase text-stone-700">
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
                                className="rounded-full bg-stone-950 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-stone-800 cursor-pointer disabled:opacity-50"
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
                                className="rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-700 transition hover:border-rose-400 hover:text-rose-700 cursor-pointer disabled:opacity-50"
                              />
                            </form>
                          </div>
                        )}
                      </div>

                      <p className="text-xs leading-relaxed text-stone-600">{act.rationale}</p>

                      {(claims.length > 0 || contradictions.length > 0) && (
                        <div className="grid gap-3 border-t border-stone-200/70 pt-3 sm:grid-cols-2 text-[11px]">
                          <div>
                            <div className="font-mono text-[10px] uppercase text-stone-500">
                              Extracted Claims ({claims.length})
                            </div>
                            <ul className="mt-1 space-y-1 text-stone-700">
                              {claims.slice(0, 3).map((c, i) => (
                                <li key={i}>• {c}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <div className="font-mono text-[10px] uppercase text-stone-500">
                              Contradictions ({contradictions.length})
                            </div>
                            <p className="mt-1 text-stone-700">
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

                {/* Lock 02: Proof of Resolution */}
                {incident.status !== "resolved" ? (
                  <div className="border-t border-stone-100 pt-4">
                    {!hasApprovedAction ? (
                      <div className="rounded-xl border border-dashed border-stone-300 bg-[#FAF9F6] px-4 py-3 text-xs text-stone-600">
                        <span className="font-mono font-semibold uppercase text-stone-900">
                          Gate Locked:{" "}
                        </span>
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
                            className="sm:col-span-7 rounded-xl border border-stone-300 bg-[#FAF9F6] px-3.5 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:bg-white focus:outline-none"
                          />
                          <input
                            type="url"
                            name="proofUrl"
                            placeholder="Optional public proof URL (SSRF checked)"
                            className="sm:col-span-5 rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:bg-white focus:outline-none"
                          />
                        </div>
                        <div className="flex justify-end">
                          <PendingButton
                            idleLabel="Attach Proof & Mark Resolved →"
                            pendingLabel="Recording Proof..."
                            className="rounded-full bg-gradient-to-r from-amber-800 to-amber-700 px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:from-amber-900 hover:to-amber-800 cursor-pointer disabled:opacity-50"
                          />
                        </div>
                      </form>
                    )}
                  </div>
                ) : (
                  hasProof && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-1.5">
                      <div className="flex items-center justify-between font-mono text-[11px]">
                        <span className="font-semibold text-emerald-800">
                          ✓ VERIFIED PROOF OF RESOLUTION RECORDED
                        </span>
                        <span className="text-emerald-700/70">IMMUTABLE POSTGRESQL RECORD</span>
                      </div>
                      {proofItems.map((p) => (
                        <div key={p.id} className="text-xs text-stone-800">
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
