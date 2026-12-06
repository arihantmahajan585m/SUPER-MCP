import Link from "next/link";
import {
  approveProposedAction,
  getLiveIncidentsFeed,
  submitProofAndResolve,
} from "./actions";

export const dynamic = "force-dynamic";

export default async function IncidentsPage() {
  const { incidents, locations, actions, evidence, error } = await getLiveIncidentsFeed();

  const locationByIncident = new Map(
    locations.map((loc) => [loc.incident_id, loc.formatted_address])
  );

  return (
    <main className="mx-auto max-w-5xl px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
            Live PostgreSQL Coordination Queue
          </p>
          <h1 className="text-2xl font-semibold text-zinc-100 mt-1">
            Active Community Incidents ({incidents.length})
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Human approval and verified Proof of Resolution are enforced before any incident can close.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/discover"
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500"
          >
            + Report Incident
          </Link>
          <Link
            href="/dashboard"
            className="rounded-lg border border-zinc-700 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-zinc-900"
          >
            Command Dashboard
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-800 bg-red-950/50 p-4 text-sm text-red-200">
          Database query error: {error}
        </div>
      )}

      {incidents.length === 0 ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-8 text-center space-y-3">
          <p className="text-zinc-300 font-medium">No incidents recorded in Supabase yet.</p>
          <Link
            href="/discover"
            className="inline-block rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white"
          >
            Submit First Issue on /discover
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {incidents.map((incident) => {
            const incidentActions = actions.filter((a) => a.incident_id === incident.id);
            const incidentEvidence = evidence.filter((e) => e.incident_id === incident.id);
            const hasApprovedAction = incidentActions.some((a) => a.status === "approved");
            const hasProof = incidentEvidence.some(
              (e) =>
                e.evidence_stage === "proof_of_resolution" &&
                e.verification_status === "corroborated"
            );

            return (
              <article
                key={incident.id}
                className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-mono">
                      <span className="rounded bg-zinc-800 px-2 py-0.5 text-zinc-300">
                        {incident.category}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 uppercase ${
                          incident.status === "resolved"
                            ? "bg-emerald-950 text-emerald-300 border border-emerald-700"
                            : "bg-amber-950 text-amber-300 border border-amber-700"
                        }`}
                      >
                        {incident.status}
                      </span>
                    </div>
                    <h2 className="text-lg font-semibold text-zinc-100 mt-2">
                      {incident.title}
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Location: {locationByIncident.get(incident.id) ?? "Unspecified"}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-zinc-500">
                    {new Date(incident.created_at).toLocaleString()}
                  </span>
                </div>

                <p className="text-sm text-zinc-300">{incident.description}</p>

                {incidentActions.map((act) => (
                  <div
                    key={act.id}
                    className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-mono text-sky-400">
                        AI Proposed Action: {act.action_type} ({act.status})
                      </span>
                      {act.status !== "approved" && (
                        <form action={approveProposedAction}>
                          <input type="hidden" name="actionId" value={act.id} />
                          <input type="hidden" name="incidentId" value={incident.id} />
                          <button
                            type="submit"
                            className="rounded bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-500"
                          >
                            Approve Action (Human Gate)
                          </button>
                        </form>
                      )}
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed">{act.rationale}</p>
                  </div>
                ))}

                {incident.status !== "resolved" && (
                  <div className="border-t border-zinc-800 pt-4">
                    {!hasApprovedAction ? (
                      <p className="text-xs text-amber-400">
                        Gate Locked: Approve the AI proposed action above before attaching Proof of Resolution.
                      </p>
                    ) : (
                      <form action={submitProofAndResolve} className="flex flex-wrap gap-3">
                        <input type="hidden" name="incidentId" value={incident.id} />
                        <input type="hidden" name="currentStatus" value={incident.status} />
                        <input
                          type="hidden"
                          name="hasApprovedAction"
                          value={String(hasApprovedAction)}
                        />
                        <input
                          type="text"
                          name="proofNotes"
                          required
                          placeholder="Enter post-remediation verification note or inspection URL..."
                          className="flex-1 min-w-[260px] rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-500"
                        >
                          Attach Proof & Mark Resolved
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {hasProof && (
                  <p className="text-xs font-mono text-emerald-400">
                    Verified Proof of Resolution recorded in PostgreSQL.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
