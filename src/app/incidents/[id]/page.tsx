import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getLiveIncidentsFeed } from "@/app/incidents/actions";
import { formatCategoryLabel } from "@/lib/domain/incident";

export const instant = false;

async function IncidentCase({ id }: { id: string }) {
  const { incidents, locations, actions, evidence, sources, runs, reports, error } =
    await getLiveIncidentsFeed();
  const incident = incidents.find((row) => row.id === id);
  if (!incident) {
    notFound();
  }

  const location = locations.find((row) => row.incident_id === id);
  const incidentActions = actions.filter((row) => row.incident_id === id);
  const incidentEvidence = evidence.filter((row) => row.incident_id === id);
  const incidentSources = sources.filter((row) => row.incident_id === id);
  const incidentRuns = runs.filter((row) => row.incident_id === id);
  const certificate = reports.find((row) => row.incident_id === id && row.is_published);
  const hasApproved = incidentActions.some((row) => row.status === "approved");
  const hasProof = incidentEvidence.some(
    (row) =>
      row.evidence_stage === "proof_of_resolution" && row.verification_status === "corroborated"
  );

  const timeline = [
    {
      label: "Discovered",
      done: true,
      detail: new Date(incident.created_at).toLocaleString(),
    },
    {
      label: "AI investigation",
      done: incidentRuns.length > 0,
      detail: incidentRuns[0]
        ? `${incidentRuns[0].provider} · ${Math.round(Number(incidentRuns[0].confidence_score ?? 0) * 100)}%`
        : "Awaiting adapter run",
    },
    {
      label: "Human gate",
      done: hasApproved,
      detail: hasApproved ? "Approved" : "Pending operator decision",
    },
    {
      label: "Proof of Resolution",
      done: hasProof,
      detail: hasProof ? "Corroborated post-fix evidence" : "Lock still open",
    },
    {
      label: "Resolved",
      done: incident.status === "resolved",
      detail: incident.resolution_verified_at
        ? new Date(incident.resolution_verified_at).toLocaleString()
        : incident.status,
    },
  ];

  return (
    <main className="space-y-6">
      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 font-mono text-xs text-rose-900">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 pb-5">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-500">
            Case file · {formatCategoryLabel(incident.category)}
          </p>
          <h1 className="font-editorial mt-1 text-3xl font-medium tracking-tight text-stone-900">
            {incident.title}
          </h1>
          <p className="mt-1 font-mono text-[11px] text-stone-500">
            {location?.formatted_address ?? "Unspecified location"} · {incident.status}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/incidents"
            className="rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-800"
          >
            ← Governance Gate
          </Link>
          {certificate ? (
            <Link
              href={`/reports/${certificate.public_slug}`}
              className="rounded-full bg-emerald-800 px-4 py-2 text-xs font-semibold text-white"
            >
              Open certificate
            </Link>
          ) : null}
        </div>
      </div>

      <ol className="grid gap-2 sm:grid-cols-5">
        {timeline.map((step, index) => (
          <li
            key={step.label}
            className={`rounded-2xl border p-3 ${
              step.done
                ? "border-emerald-200 bg-emerald-50/70"
                : "border-stone-200 bg-white"
            }`}
          >
            <div className="font-mono text-[10px] text-stone-500">0{index + 1}</div>
            <div className="mt-1 text-xs font-semibold text-stone-900">{step.label}</div>
            <p className="mt-1 text-[11px] text-stone-500">{step.detail}</p>
          </li>
        ))}
      </ol>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3">
        <h2 className="font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-400">
          Citizen description
        </h2>
        <p className="text-sm leading-relaxed text-stone-700">{incident.description}</p>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3">
          <h2 className="font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-400">
            Proposed actions
          </h2>
          {incidentActions.length === 0 ? (
            <p className="text-xs text-stone-500">No AI proposals recorded yet.</p>
          ) : (
            incidentActions.map((action) => (
              <div key={action.id} className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-stone-500">
                  <span>{action.action_type}</span>
                  <span className="uppercase">{action.status}</span>
                </div>
                <p className="mt-1 text-xs text-stone-700">{action.rationale}</p>
              </div>
            ))
          )}
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3">
          <h2 className="font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-400">
            Evidence & sources
          </h2>
          {incidentEvidence.length === 0 && incidentSources.length === 0 ? (
            <p className="text-xs text-stone-500">No evidence artifacts yet.</p>
          ) : (
            <>
              {incidentEvidence.map((item) => (
                <div key={item.id} className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3">
                  <div className="font-mono text-[10px] text-stone-500">
                    {item.evidence_stage} · {item.verification_status}
                  </div>
                  {(item.extracted_claims ?? []).map((claim) => (
                    <p key={claim} className="mt-1 text-xs text-stone-700">
                      {claim}
                    </p>
                  ))}
                </div>
              ))}
              {incidentSources.map((source) => (
                <div key={source.id} className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3">
                  <div className="text-xs font-medium text-stone-900">
                    {source.title || source.domain || source.source_type}
                  </div>
                  {source.url ? (
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-block font-mono text-[10px] text-amber-800 underline"
                    >
                      {source.url}
                    </a>
                  ) : null}
                </div>
              ))}
            </>
          )}
        </div>
      </section>
    </main>
  );
}

export default async function IncidentCasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-stone-200 bg-white p-8 font-mono text-xs text-stone-500">
          Loading incident case file...
        </div>
      }
    >
      <IncidentCase id={id} />
    </Suspense>
  );
}
