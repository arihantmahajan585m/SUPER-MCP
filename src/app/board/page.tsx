import { Suspense } from "react";
import { getLiveIncidentsFeed } from "@/app/incidents/actions";
import { BoardClient } from "@/components/BoardClient";

export const instant = false;

async function BoardContent() {
  const { incidents, locations, actions, evidence, error } = await getLiveIncidentsFeed();
  return (
    <BoardClient
      incidents={incidents}
      locations={locations}
      actions={actions}
      evidence={evidence}
      error={error}
    />
  );
}

export default function BoardPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-stone-200 bg-white p-8 font-mono text-xs text-stone-500">
          Loading Resolution Tracker Board...
        </div>
      }
    >
      <BoardContent />
    </Suspense>
  );
}
