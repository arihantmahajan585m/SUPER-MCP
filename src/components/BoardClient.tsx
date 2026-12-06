"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type {
  EvidenceItemRow,
  IncidentLocationRow,
  IncidentRow,
  ProposedActionRow,
} from "@/app/incidents/actions";
import { formatCategoryLabel } from "@/lib/domain/incident";

export function BoardClient({
  incidents,
  locations,
  actions,
  evidence,
  error,
}: {
  incidents: IncidentRow[];
  locations: IncidentLocationRow[];
  actions: ProposedActionRow[];
  evidence: EvidenceItemRow[];
  error?: string | null;
}) {
  const [query, setQuery] = useState("");
  const locationMap = useMemo(
    () => new Map(locations.map((row) => [row.incident_id, row.formatted_address])),
    [locations]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return incidents;
    return incidents.filter((incident) => {
      const loc = (locationMap.get(incident.id) ?? "").toLowerCase();
      return (
        incident.title.toLowerCase().includes(q) ||
        incident.category.toLowerCase().includes(q) ||
        loc.includes(q)
      );
    });
  }, [incidents, locationMap, query]);

  const awaitingGate = filtered.filter((inc) => {
    if (inc.status === "resolved") return false;
    return !actions.some((a) => a.incident_id === inc.id && a.status === "approved");
  });

  const awaitingProof = filtered.filter((inc) => {
    if (inc.status === "resolved") return false;
    return actions.some((a) => a.incident_id === inc.id && a.status === "approved");
  });

  const resolvedVerified = filtered.filter((inc) => inc.status === "resolved");

  const columns = [
    {
      key: "gate",
      title: "01 · Awaiting Human Gate",
      subtitle: "AI proposal quarantined in pending_approval",
      items: awaitingGate,
      badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
    },
    {
      key: "proof",
      title: "02 · Gate Approved · Needs Proof",
      subtitle: "Lock 01 passed; awaiting post-fix evidence",
      items: awaitingProof,
      badgeClass: "border-stone-300 bg-stone-100 text-stone-800",
    },
    {
      key: "resolved",
      title: "03 · Proof Verified · Resolved",
      subtitle: "Both governance & remediation locks passed",
      items: resolvedVerified,
      badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
    },
  ];

  return (
    <main className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200/90 pb-5">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-500">
            Execution & Truth
          </p>
          <h1 className="font-editorial mt-1 text-3xl font-medium tracking-tight text-stone-900">
            Resolution Tracker Board
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-stone-600">
            Visual two-lock pipeline tracking every hazard from AI quarantine to human approval and
            verified Proof of Resolution.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search title, category, or place..."
            className="w-full sm:w-64 rounded-full border border-stone-200 bg-white px-4 py-2 text-xs"
          />
          <Link
            href="/discover?demo=storm-drain"
            className="rounded-full bg-gradient-to-r from-amber-800 to-amber-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:from-amber-900 hover:to-amber-800"
          >
            + New Hazard
          </Link>
          <Link
            href="/incidents"
            className="rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-800 transition hover:border-stone-500"
          >
            Act in Governance Gate →
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 font-mono text-xs text-rose-900">
          Database query error: {error}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        {columns.map((col) => (
          <section
            key={col.key}
            className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-3"
          >
            <div className="flex items-start justify-between gap-2 border-b border-stone-100 pb-3">
              <div>
                <h2 className="text-xs font-semibold text-stone-900">{col.title}</h2>
                <p className="mt-0.5 text-[11px] text-stone-500">{col.subtitle}</p>
              </div>
              <span
                className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${col.badgeClass}`}
              >
                {col.items.length}
              </span>
            </div>

            {col.items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-stone-200 bg-[#FAF9F6] p-5 text-center text-[11px] text-stone-500">
                No incidents in this stage.
              </div>
            ) : (
              <div className="space-y-2.5">
                {col.items.map((inc) => {
                  const hasProof = evidence.some(
                    (e) =>
                      e.incident_id === inc.id &&
                      e.evidence_stage === "proof_of_resolution" &&
                      e.verification_status === "corroborated"
                  );
                  return (
                    <Link
                      key={inc.id}
                      href={`/incidents/${inc.id}`}
                      className="block rounded-xl border border-stone-200 bg-[#FAF9F6] p-3.5 transition hover:border-stone-400 hover:bg-white"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-stone-500">
                        <span>{formatCategoryLabel(inc.category)}</span>
                        <span>{hasProof ? "PROOF ✓" : inc.status.toUpperCase()}</span>
                      </div>
                      <h3 className="mt-1 text-xs font-semibold text-stone-900 line-clamp-2">
                        {inc.title}
                      </h3>
                      <p className="mt-1 font-mono text-[10px] text-stone-500 truncate">
                        {locationMap.get(inc.id) ?? "Unspecified location"}
                      </p>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
