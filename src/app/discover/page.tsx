"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { PROBLEM_CATEGORIES, type ProblemCategory } from "@/lib/domain/incident";
import { submitDiscoverIncident, type DiscoverActionState } from "./actions";

const initialState: DiscoverActionState = { ok: false };

interface DemoPreset {
  label: string;
  title: string;
  category: ProblemCategory;
  locationText: string;
  description: string;
  referenceUrl: string;
}

const DEMO_PRESETS: DemoPreset[] = [
  {
    label: "Storm Drain Collapse",
    title: "Collapsed storm drain grate near Sector 14 school crossing",
    category: "damaged_roads_potholes",
    locationText: "Sector 14 Main Arterial, Gate 2 Crossing, Ward 19",
    description:
      "Heavy monsoon runoff dislodged the cast-iron storm drain cover leaving a 3-foot open cavity adjacent to the pedestrian crosswalk. Two wheelers have already swerved into oncoming lanes.",
    referenceUrl: "",
  },
  {
    label: "Water Main Contamination",
    title: "Burst drinking water pipeline mixing with stormwater drain",
    category: "water_shortage_leakage",
    locationText: "Block C Market Lane, Near Overhead Reservoir 4",
    description:
      "Pressurized municipal water supply line fractured underground yesterday evening. Residents report turbid, foul-smelling water across 40 households and continuous street flooding.",
    referenceUrl: "",
  },
  {
    label: "Exposed Transformer",
    title: "Unlatched 11kV feeder pillar with exposed live busbars",
    category: "electricity_interruption",
    locationText: "Nehru Bus Bay East Corner, Substation Feeder 07",
    description:
      "The protective steel door of the roadside distribution transformer is missing its lock and swinging open next to a public bus shelter, causing intermittent arcing during evening load.",
    referenceUrl: "",
  },
];

function formatCategoryLabel(cat: string): string {
  return cat
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export default function DiscoverPage() {
  const [state, formAction, isPending] = useActionState(submitDiscoverIncident, initialState);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ProblemCategory>(PROBLEM_CATEGORIES[0]);
  const [locationText, setLocationText] = useState("");
  const [description, setDescription] = useState("");
  const [referenceUrl, setReferenceUrl] = useState("");

  function loadPreset(preset: DemoPreset) {
    setTitle(preset.title);
    setCategory(preset.category);
    setLocationText(preset.locationText);
    setDescription(preset.description);
    setReferenceUrl(preset.referenceUrl);
  }

  return (
    <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 space-y-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-800/90 pb-6">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-widest text-sky-400">
            02 / Intake & Live Verification
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Discover & Corroborate Hazard
          </h1>
          <p className="max-w-2xl text-sm text-zinc-400">
            Submit structured location, hazard details, and an optional public URL. Every report
            passes SSRF validation, Olostep corroboration, and AI claim extraction—never closing
            without human approval and Proof of Resolution.
          </p>
        </div>

        <Link
          href="/incidents"
          className="rounded-full border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-medium text-amber-300 transition hover:border-amber-400 hover:bg-amber-500/20"
        >
          Open Governance Queue →
        </Link>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Intake Form */}
        <section className="lg:col-span-7 space-y-5">
          {/* Quick Demo Presets */}
          <div className="rounded-2xl border border-sky-500/25 bg-[#0B101B] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-sky-300">
                Quick Demo Scenarios
              </span>
              <span className="font-mono text-[10px] text-zinc-400">
                1-Click Populate for Live Pitch
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {DEMO_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => loadPreset(preset)}
                  className="rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-200 transition hover:border-sky-400 hover:bg-sky-400 hover:text-zinc-950 cursor-pointer"
                >
                  + {preset.label}
                </button>
              ))}
            </div>
          </div>

          <form
            action={formAction}
            className="rounded-2xl border border-zinc-800 bg-[#0B101B] p-6 space-y-5"
          >
            <div>
              <label
                htmlFor="title"
                className="block font-mono text-xs uppercase tracking-wider text-zinc-300"
              >
                Issue Title
              </label>
              <input
                id="title"
                name="title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Collapsed storm drain cover near main crosswalk"
                className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-400 focus:outline-none"
              />
              {state.fieldErrors?.title && (
                <p className="mt-1.5 font-mono text-xs text-rose-400">
                  {state.fieldErrors.title[0]}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="category"
                  className="block font-mono text-xs uppercase tracking-wider text-zinc-300"
                >
                  Hazard Category
                </label>
                <select
                  id="category"
                  name="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProblemCategory)}
                  className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
                >
                  {PROBLEM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} className="bg-zinc-950 text-white">
                      {formatCategoryLabel(cat)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="locationText"
                  className="block font-mono text-xs uppercase tracking-wider text-zinc-300"
                >
                  Location / Landmark
                </label>
                <input
                  id="locationText"
                  name="locationText"
                  required
                  value={locationText}
                  onChange={(e) => setLocationText(e.target.value)}
                  placeholder="Street, ward, or landmark"
                  className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-400 focus:outline-none"
                />
                {state.fieldErrors?.locationText && (
                  <p className="mt-1.5 font-mono text-xs text-rose-400">
                    {state.fieldErrors.locationText[0]}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="description"
                className="block font-mono text-xs uppercase tracking-wider text-zinc-300"
              >
                Hazard Description & Observed Impact
              </label>
              <textarea
                id="description"
                name="description"
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe physical damage, duration, safety risk, and visible landmarks..."
                className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-400 focus:outline-none"
              />
              {state.fieldErrors?.description && (
                <p className="mt-1.5 font-mono text-xs text-rose-400">
                  {state.fieldErrors.description[0]}
                </p>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="referenceUrl"
                  className="block font-mono text-xs uppercase tracking-wider text-zinc-300"
                >
                  Public Reference URL (Optional)
                </label>
                <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                  SSRF GUARD ACTIVE
                </span>
              </div>
              <input
                id="referenceUrl"
                name="referenceUrl"
                value={referenceUrl}
                onChange={(e) => setReferenceUrl(e.target.value)}
                placeholder="https://example.org/civic-notice"
                className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-400 focus:outline-none"
              />
              <p className="mt-1.5 text-[11px] text-zinc-500">
                Only public HTTP/HTTPS URLs on ports 80/443 are permitted. Private IPs, localhost,
                and metadata endpoints are rejected.
              </p>
              {state.fieldErrors?.referenceUrl && (
                <p className="mt-1.5 font-mono text-xs text-rose-400">
                  {state.fieldErrors.referenceUrl[0]}
                </p>
              )}
            </div>

            {state.error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 p-3.5 text-xs text-rose-200">
                <span className="font-mono uppercase text-rose-400">Validation / Error: </span>
                {state.error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 pt-4">
              <span className="font-mono text-[11px] text-zinc-400">
                Target state after intake:{" "}
                <strong className="text-amber-300">COORDINATING</strong>
              </span>
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 px-6 py-2.5 text-xs font-semibold text-zinc-950 shadow-sm transition hover:from-emerald-400 hover:to-teal-300 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {isPending ? "Running Research & AI Critic..." : "Submit & Run Verification →"}
              </button>
            </div>
          </form>
        </section>

        {/* Right: Live Verification Pipeline & Dossier */}
        <section className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-zinc-800 bg-[#0B101B] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs uppercase tracking-wider text-zinc-200">
                Verification Pipeline
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] ${
                  isPending
                    ? "bg-sky-500/20 text-sky-300 animate-pulse"
                    : state.ok
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-zinc-900 text-zinc-400"
                }`}
              >
                {isPending ? "EXECUTING" : state.ok ? "COMPLETED" : "STANDBY"}
              </span>
            </div>

            <ol className="space-y-2 text-xs">
              {[
                ["01", "Zod & SSRF URL Sanitization"],
                ["02", "Olostep Public Web Corroboration"],
                ["03", "AI Claim & Contradiction Extraction"],
                ["04", "PostgreSQL Persistence + Audit Log"],
                ["05", "Human Gate & Proof-of-Resolution Lock"],
              ].map(([num, label]) => (
                <li
                  key={num}
                  className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-950/90 px-3 py-2"
                >
                  <span className="text-zinc-300">
                    <span className="mr-2 font-mono text-sky-400">{num}</span>
                    {label}
                  </span>
                  <span
                    className={`font-mono text-[10px] ${
                      isPending
                        ? "text-sky-300"
                        : state.ok
                        ? "text-emerald-400"
                        : "text-zinc-500"
                    }`}
                  >
                    {isPending ? "RUNNING..." : state.ok ? "DONE ✓" : "READY"}
                  </span>
                </li>
              ))}
            </ol>
          </div>

          {state.ok && state.result ? (
            <div className="rounded-2xl border border-emerald-500/35 bg-[#0B101B] p-6 space-y-5 shadow-lg shadow-emerald-950/20">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-4">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-emerald-400">
                    Verified Intake Dossier
                  </span>
                  <h2 className="text-base font-semibold text-white">
                    Incident Queued for Human Gate
                  </h2>
                </div>
                <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 font-mono text-[11px] font-semibold uppercase text-amber-300">
                  {state.result.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                  <div className="font-mono text-[10px] text-zinc-500">PROVIDERS</div>
                  <div className="mt-1 font-mono text-sky-300">
                    {state.result.researchProvider} / {state.result.reasoningProvider}
                  </div>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                  <div className="font-mono text-[10px] text-zinc-500">PROPOSED ACTION</div>
                  <div className="mt-1 font-mono text-emerald-300">
                    {state.result.recommendedAction}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-zinc-400">AI CONFIDENCE SCORE</span>
                  <span className="text-emerald-300">
                    {Math.round(state.result.confidenceScore * 100)}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-zinc-900">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all"
                    style={{ width: `${Math.round(state.result.confidenceScore * 100)}%` }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 text-xs leading-relaxed text-zinc-300">
                <div className="mb-1 font-mono text-[10px] uppercase text-sky-400">
                  Verification Summary
                </div>
                {state.result.summary}
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="font-mono text-[10px] uppercase text-emerald-400">
                    Extracted Claims ({state.result.extractedClaims.length})
                  </div>
                  <ul className="mt-1.5 space-y-1 text-zinc-300">
                    {state.result.extractedClaims.map((claim, idx) => (
                      <li
                        key={idx}
                        className="rounded-lg border border-zinc-800/80 bg-zinc-950 px-3 py-1.5"
                      >
                        • {claim}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <div className="font-mono text-[10px] uppercase text-amber-400">
                    Contradictions Flagged ({state.result.contradictions.length})
                  </div>
                  {state.result.contradictions.length === 0 ? (
                    <p className="mt-1 font-mono text-[11px] text-zinc-500">
                      0 source contradictions detected.
                    </p>
                  ) : (
                    <ul className="mt-1.5 space-y-1 text-amber-200">
                      {state.result.contradictions.map((c, idx) => (
                        <li
                          key={idx}
                          className="rounded-lg border border-amber-500/30 bg-amber-950/30 px-3 py-1.5"
                        >
                          ! {c}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {state.result.citations.length > 0 && (
                  <div>
                    <div className="font-mono text-[10px] uppercase text-sky-400">
                      Corroborated Citations ({state.result.citationsCount})
                    </div>
                    <ul className="mt-1.5 space-y-1.5">
                      {state.result.citations.map((cit, idx) => (
                        <li
                          key={idx}
                          className="rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 text-[11px]"
                        >
                          <a
                            href={cit.url}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-sky-300 underline underline-offset-4 hover:text-sky-200"
                          >
                            {cit.title}
                          </a>
                          <div className="mt-0.5 font-mono text-[10px] text-zinc-500">
                            {cit.domain} · {cit.sourceType}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-4 text-xs">
                <div className="font-mono text-[10px] uppercase tracking-wider text-amber-400">
                  Proof-of-Resolution Gate Status: LOCKED
                </div>
                <p className="mt-1 text-amber-100/90">
                  {state.result.resolutionGatePreview.reason}
                </p>
                <Link
                  href="/incidents"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 px-4 py-1.5 text-xs font-semibold text-zinc-950 transition hover:from-amber-300 hover:to-orange-300"
                >
                  Approve & Attach Proof in Incidents Queue →
                </Link>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-zinc-800 bg-[#0B101B]/60 p-6 text-center text-xs text-zinc-500">
              Submit a civic hazard on the left (or load a Quick Demo Scenario) to watch live
              corroboration, claim extraction, and governance queuing.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
