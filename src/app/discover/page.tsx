"use client";

import { useActionState } from "react";
import { PROBLEM_CATEGORIES } from "@/lib/domain/incident";
import { submitDiscoverIncident, type DiscoverActionState } from "./actions";

const initialState: DiscoverActionState = { ok: false };

export default function DiscoverPage() {
  const [state, formAction, isPending] = useActionState(submitDiscoverIncident, initialState);

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-2xl font-bold tracking-tight">Discover — Report a Community Issue</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Submit location, description, and an optional public reference URL. Incidents cannot be
        marked resolved without verified post-remediation evidence and human approval.
      </p>

      <form action={formAction} className="mt-6 space-y-4">
        <div>
          <label className="block text-sm font-medium">Issue Title</label>
          <input name="title" required placeholder="e.g., Collapsed storm drain cover" className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm" />
          {state.fieldErrors?.title && <p className="mt-1 text-xs text-red-600">{state.fieldErrors.title[0]}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium">Category</label>
          <select name="category" className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm">
            {PROBLEM_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat.replaceAll("_", " ")}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium">Location / Landmark</label>
          <input name="locationText" required placeholder="Street, ward, or landmark" className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm" />
          {state.fieldErrors?.locationText && <p className="mt-1 text-xs text-red-600">{state.fieldErrors.locationText[0]}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium">Description</label>
          <textarea name="description" rows={4} required placeholder="Describe the hazard and visible impact..." className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm" />
          {state.fieldErrors?.description && <p className="mt-1 text-xs text-red-600">{state.fieldErrors.description[0]}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium">Public Reference URL (Optional — SSRF Protected)</label>
          <input name="referenceUrl" placeholder="https://example.org/civic-notice" className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm" />
          {state.fieldErrors?.referenceUrl && <p className="mt-1 text-xs text-red-600">{state.fieldErrors.referenceUrl[0]}</p>}
        </div>

        {state.error && <p className="text-sm text-red-600">{state.error}</p>}

        <button type="submit" disabled={isPending} className="rounded-md bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
          {isPending ? "Investigating & Verifying..." : "Submit & Run Verification"}
        </button>
      </form>

      {state.ok && state.result && (
        <section className="mt-8 rounded-lg border border-neutral-200 bg-neutral-50 p-5 text-sm">
          <h2 className="font-semibold">Pipeline Output (Live Groq + Supabase)</h2>
          <ul className="mt-3 space-y-1.5">
            <li><strong>Incident State:</strong> {state.result.status}</li>
            <li><strong>Providers Used:</strong> Research ({state.result.researchProvider}) / Reasoning ({state.result.reasoningProvider})</li>
            <li><strong>Corroborated Citations:</strong> {state.result.citationsCount}</li>
            <li><strong>Proposed Action:</strong> {state.result.recommendedAction} (Confidence: {state.result.confidenceScore})</li>
            <li><strong>Verification Summary:</strong> {state.result.summary}</li>
            <li className="text-amber-700"><strong>Proof of Resolution Gate:</strong> {state.result.resolutionGatePreview.reason}</li>
          </ul>
        </section>
      )}
    </main>
  );
}
