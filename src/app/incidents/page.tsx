import { Suspense } from "react";
import { getLiveIncidentsFeed } from "./actions";
import { IncidentsQueueClient } from "@/components/IncidentsQueueClient";

export const instant = false;

async function IncidentsContent() {
  const { incidents, locations, actions, evidence, sources, runs, error } =
    await getLiveIncidentsFeed();

  const locationMap: Record<string, string> = {};
  for (const loc of locations) {
    locationMap[loc.incident_id] = loc.formatted_address;
  }

  return (
    <IncidentsQueueClient
      incidents={incidents}
      locationMap={locationMap}
      actions={actions}
      evidence={evidence}
      sources={sources}
      runs={runs}
      error={error}
    />
  );
}

export default function IncidentsPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
          <div className="rounded-2xl border border-zinc-800 bg-[#0B0B0D] p-8 font-mono text-xs text-zinc-400">
            Loading live PostgreSQL governance queue...
          </div>
        </main>
      }
    >
      <IncidentsContent />
    </Suspense>
  );
}
