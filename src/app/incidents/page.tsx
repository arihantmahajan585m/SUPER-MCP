import { Suspense } from "react";
import { getLiveIncidentsFeed } from "./actions";
import { IncidentsQueueClient } from "@/components/IncidentsQueueClient";
import { canEnableDemoOperatorLogin } from "@/lib/domain/auth";
import { getAuthenticatedOperator } from "@/lib/supabase/auth";

export const instant = false;

async function IncidentsContent() {
  const [{ incidents, locations, actions, evidence, sources, runs, reports, error }, operator] =
    await Promise.all([getLiveIncidentsFeed(), getAuthenticatedOperator()]);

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
      reports={reports}
      operator={operator}
      error={error}
      showDemoLogin={canEnableDemoOperatorLogin(
        process.env.NODE_ENV,
        process.env.DEMO_OPERATOR_PASSWORD
      )}
    />
  );
}

export default function IncidentsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-stone-200 bg-white p-8 font-mono text-xs text-stone-500">
          Loading live Governance Gate queue...
        </div>
      }
    >
      <IncidentsContent />
    </Suspense>
  );
}
