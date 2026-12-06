"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import type { DiscoverActionState, DiscoverStreamMessage } from "@/lib/domain/discover";
import { PROBLEM_CATEGORIES, type ProblemCategory } from "@/lib/domain/incident";

const initialState: DiscoverActionState = { ok: false };

const PIPELINE_STEPS = [
  ["01", "Zod, Magic-Byte & SSRF Sanitization"],
  ["02", "Olostep Research Job + Idempotency Key"],
  ["03", "AI Claim & Contradiction Extraction"],
  ["04", "PostgreSQL Persistence + Audit Log"],
  ["05", "Human Gate & Proof-of-Resolution Lock"],
] as const;

const PIPELINE_STEP_DETAILS = [
  "Validating report fields, evidence file signatures, and reference URL safety.",
  "Researching public sources and collecting citations for the reported hazard.",
  "Extracting claims and checking the gathered evidence for contradictions.",
  "Saving the incident, evidence, and audit trail to PostgreSQL.",
  "Automated checks are complete; the dossier is ready for human review.",
] as const;

type PipelineStepStatus = "ready" | "running" | "completed" | "failed" | "waiting";

const INITIAL_STEP_STATUSES: PipelineStepStatus[] = [
  "ready",
  "ready",
  "ready",
  "ready",
  "waiting",
];

interface DemoPreset {
  slug: string;
  label: string;
  title: string;
  category: ProblemCategory;
  locationText: string;
  description: string;
  referenceUrl: string;
}

const DEMO_PRESETS: DemoPreset[] = [
  {
    slug: "storm-drain",
    label: "Sector 14 Storm Drain",
    title: "Collapsed storm drain grate near Sector 14 school crossing",
    category: "damaged_roads_potholes",
    locationText: "Sector 14 Main Arterial, Gate 2 Crossing, Ward 19",
    description:
      "Heavy monsoon runoff dislodged the cast-iron storm drain cover leaving a 3-foot open cavity adjacent to the pedestrian crosswalk. Two wheelers have already swerved into oncoming lanes.",
    referenceUrl: "",
  },
  {
    slug: "water-main",
    label: "Water Main Contamination",
    title: "Burst drinking water pipeline mixing with stormwater drain",
    category: "water_shortage_leakage",
    locationText: "Block C Market Lane, Near Overhead Reservoir 4",
    description:
      "Pressurized municipal water supply line fractured underground yesterday evening. Residents report turbid, foul-smelling water across 40 households and continuous street flooding.",
    referenceUrl: "",
  },
  {
    slug: "transformer",
    label: "Exposed 11kV Transformer",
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

function DiscoverInner() {
  const searchParams = useSearchParams();
  const initialDemo = searchParams.get("demo");
  const matchedPreset = DEMO_PRESETS.find((p) => p.slug === initialDemo);

  const [state, setState] = useState<DiscoverActionState>(initialState);
  const [isPending, setIsPending] = useState(false);
  const [showExecution, setShowExecution] = useState(false);
  const [stepStatuses, setStepStatuses] = useState<PipelineStepStatus[]>(INITIAL_STEP_STATUSES);
  const runningStepIndex = stepStatuses.findIndex((status) => status === "running");
  const failedStepIndex = stepStatuses.findIndex((status) => status === "failed");
  const lastCompletedStepIndex = stepStatuses.lastIndexOf("completed");
  const displayedStep =
    runningStepIndex >= 0
      ? runningStepIndex + 1
      : Math.min(Math.max(lastCompletedStepIndex + 2, 1), 4);

  const [title, setTitle] = useState(matchedPreset?.title ?? "");
  const [category, setCategory] = useState<ProblemCategory>(
    matchedPreset?.category ?? PROBLEM_CATEGORIES[0]
  );
  const [locationText, setLocationText] = useState(matchedPreset?.locationText ?? "");
  const [description, setDescription] = useState(matchedPreset?.description ?? "");
  const [referenceUrl, setReferenceUrl] = useState(matchedPreset?.referenceUrl ?? "");

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<{
    name: string;
    storagePath: string;
    contentHash: string;
    mediaType: string;
  } | null>(null);

  function loadPreset(preset: DemoPreset) {
    setTitle(preset.title);
    setCategory(preset.category);
    setLocationText(preset.locationText);
    setDescription(preset.description);
    setReferenceUrl(preset.referenceUrl);
  }

  function returnToReport() {
    setShowExecution(false);
    setState(initialState);
    setStepStatuses([...INITIAL_STEP_STATUSES]);
  }

  async function handleFileChange(file: File | undefined) {
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("stage", "initial_report");
      const res = await fetch("/api/evidence/upload", { method: "POST", body: fd });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        storagePath?: string;
        contentHash?: string;
        mediaType?: string;
      };
      if (!res.ok || !data.storagePath || !data.contentHash || !data.mediaType) {
        setUploadError(data.error ?? "Upload failed.");
        setUploadedFile(null);
      } else {
        setUploadedFile({
          name: file.name,
          storagePath: data.storagePath,
          contentHash: data.contentHash,
          mediaType: data.mediaType,
        });
      }
    } catch {
      setUploadError("Network error uploading evidence file.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending || uploading) return;

    const formData = new FormData(event.currentTarget);
    setState(initialState);
    setStepStatuses(["running", "ready", "ready", "ready", "waiting"]);
    setIsPending(true);
    setShowExecution(true);
    let currentStep: number | null = 1;
    let receivedResult = false;

    const updateStep = (step: number, status: PipelineStepStatus) => {
      setStepStatuses((current) =>
        current.map((currentStatus, index) => (index === step - 1 ? status : currentStatus))
      );
    };

    const handleMessage = (message: DiscoverStreamMessage) => {
      if (message.type === "progress") {
        currentStep = message.status === "running" ? message.step : currentStep;
        if (message.status !== "running" && currentStep === message.step) currentStep = null;
        updateStep(message.step, message.status);
        return;
      }

      if (message.type === "complete") {
        receivedResult = true;
        setState(message.state);
        if (!message.state.ok && currentStep !== null) updateStep(currentStep, "failed");
        return;
      }

      setState({ ok: false, error: message.error });
      if (message.step) updateStep(message.step, "failed");
    };

    try {
      const response = await fetch("/api/discover", { method: "POST", body: formData });
      if (!response.ok || !response.body) {
        const payload = (await response.json()) as {
          error?: string;
          fieldErrors?: Record<string, string[]>;
        };
        setState({
          ok: false,
          error: payload.error ?? "Could not start the verification pipeline.",
          fieldErrors: payload.fieldErrors,
        });
        if (payload.fieldErrors) {
          setShowExecution(false);
          setStepStatuses([...INITIAL_STEP_STATUSES]);
        } else if (currentStep !== null) {
          updateStep(currentStep, "failed");
        }
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const processLine = (line: string) => {
        if (!line.trim()) return;
        handleMessage(JSON.parse(line) as DiscoverStreamMessage);
      };

      while (true) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });

        let newlineIndex = buffer.indexOf("\n");
        while (newlineIndex !== -1) {
          processLine(buffer.slice(0, newlineIndex));
          buffer = buffer.slice(newlineIndex + 1);
          newlineIndex = buffer.indexOf("\n");
        }

        if (done) {
          processLine(buffer);
          break;
        }
      }

      if (!receivedResult) {
        setState({ ok: false, error: "The verification stream ended before returning a result." });
        if (currentStep !== null) updateStep(currentStep, "failed");
      }
    } catch {
      setState({ ok: false, error: "Network error while running the verification pipeline." });
      if (currentStep !== null) updateStep(currentStep, "failed");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <main className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200/90 pb-5">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-500">
            Ingest · Stage 01–03
          </p>
          <h1 className="font-editorial mt-1 text-3xl font-medium tracking-tight text-stone-900">
            {showExecution ? "Verification Run" : "Report & Corroborate Hazard"}
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-stone-600">
            {showExecution
              ? isPending
                ? "Follow each stage as your report is validated, researched, analyzed, and saved."
                : state.ok
                  ? "Verification is complete. Your report is queued for human review."
                  : "Review the failed step, then return to the report to make changes or try again."
              : "Submit structured hazard details, optional photo/PDF evidence (SHA-256 hashed in private Supabase Storage), and public URLs. Every report passes SSRF validation, Olostep corroboration, and AI claim extraction."}
          </p>
        </div>

        <Link
          href="/incidents"
          className="rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-800 transition hover:border-stone-500"
        >
          Open Governance Gate →
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: Intake Form */}
        {!showExecution && (
        <section className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                Sample Civic Scenarios
              </span>
              <span className="font-mono text-[10px] text-stone-400">
                1-Click Load for Demo
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {DEMO_PRESETS.map((preset) => (
                <button
                  key={preset.slug}
                  type="button"
                  onClick={() => loadPreset(preset)}
                  className="rounded-full border border-stone-200 bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-stone-800 transition hover:border-stone-900 hover:bg-stone-900 hover:text-white cursor-pointer"
                >
                  + {preset.label}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs space-y-4"
          >
            <input type="hidden" name="storagePath" value={uploadedFile?.storagePath ?? ""} />
            <input type="hidden" name="contentHash" value={uploadedFile?.contentHash ?? ""} />
            <input type="hidden" name="mediaType" value={uploadedFile?.mediaType ?? ""} />

            <div>
              <label
                htmlFor="title"
                className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-stone-700"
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
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:bg-white focus:outline-none"
              />
              {state.fieldErrors?.title && (
                <p className="mt-1 font-mono text-xs text-rose-700">
                  {state.fieldErrors.title[0]}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="category"
                  className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-stone-700"
                >
                  Hazard Category
                </label>
                <select
                  id="category"
                  name="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProblemCategory)}
                  className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
                >
                  {PROBLEM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {formatCategoryLabel(cat)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="locationText"
                  className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-stone-700"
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
                  className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:bg-white focus:outline-none"
                />
                {state.fieldErrors?.locationText && (
                  <p className="mt-1 font-mono text-xs text-rose-700">
                    {state.fieldErrors.locationText[0]}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="description"
                className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-stone-700"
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
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:bg-white focus:outline-none"
              />
              {state.fieldErrors?.description && (
                <p className="mt-1 font-mono text-xs text-rose-700">
                  {state.fieldErrors.description[0]}
                </p>
              )}
            </div>

            {/* Private Evidence Upload */}
            <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="evidenceFile"
                  className="font-mono text-[11px] font-semibold uppercase tracking-wider text-stone-700"
                >
                  Photo / PDF Evidence (Optional · Max 5 MB)
                </label>
                <span className="rounded-full border border-stone-200 bg-white px-2 py-0.5 font-mono text-[10px] text-stone-600">
                  SHA-256 + Magic-Byte Checked
                </span>
              </div>

              <input
                id="evidenceFile"
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                disabled={uploading}
                onChange={(e) => void handleFileChange(e.target.files?.[0])}
                className="block w-full text-xs text-stone-600 file:mr-3 file:rounded-full file:border file:border-stone-300 file:bg-white file:px-3 file:py-1 file:text-xs file:font-medium file:text-stone-800 hover:file:border-stone-500"
              />

              {uploading && (
                <p className="font-mono text-[11px] text-amber-800">
                  Validating magic bytes &amp; uploading to private Supabase Storage...
                </p>
              )}
              {uploadError && (
                <p className="font-mono text-[11px] text-rose-700">{uploadError}</p>
              )}
              {uploadedFile && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 font-mono text-[10px] text-emerald-900">
                  <span>✓ {uploadedFile.name} stored</span>
                  <span>sha256: {uploadedFile.contentHash.slice(0, 12)}…</span>
                </div>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="referenceUrl"
                  className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-stone-700"
                >
                  Public Reference URL (Optional)
                </label>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-800">
                  SSRF + DNS Guard Active
                </span>
              </div>
              <input
                id="referenceUrl"
                name="referenceUrl"
                value={referenceUrl}
                onChange={(e) => setReferenceUrl(e.target.value)}
                placeholder="https://example.org/civic-notice"
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:bg-white focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-stone-500">
                Only public HTTP/HTTPS URLs on ports 80/443 are permitted. Private IPs, obscured
                notations, credentials, and metadata hosts are blocked.
              </p>
              {state.fieldErrors?.referenceUrl && (
                <p className="mt-1 font-mono text-xs text-rose-700">
                  {state.fieldErrors.referenceUrl[0]}
                </p>
              )}
            </div>

            {state.error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                <span className="font-mono font-semibold uppercase">Error: </span>
                {state.error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
              <span className="font-mono text-[11px] text-stone-500">
                Target state: <strong className="text-stone-900">COORDINATING</strong>
              </span>
              <button
                type="submit"
                disabled={isPending || uploading}
                className="rounded-full bg-gradient-to-r from-amber-800 to-amber-700 px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:from-amber-900 hover:to-amber-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {isPending ? "Running verification..." : "Submit & Run Verification →"}
              </button>
            </div>
          </form>
        </section>
        )}

        {/* Right: Pipeline Status & Output Dossier */}
        <section className={`${showExecution ? "lg:col-span-12" : "lg:col-span-5"} space-y-4`}>
          <div
            className={
              showExecution ? "grid items-start gap-6 md:grid-cols-12" : "space-y-4"
            }
          >
            <div className={showExecution ? "md:col-span-5" : ""}>
              <div
                className={`rounded-2xl border border-stone-200 bg-white shadow-2xs ${
                  showExecution ? "space-y-4 p-6" : "space-y-3 p-5"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-500">
                    Verification Pipeline
                  </span>
                  <div className="flex items-center gap-2">
                    {showExecution && !isPending && (
                      <button
                        type="button"
                        onClick={returnToReport}
                        className="rounded-full border border-stone-300 bg-white px-3 py-1.5 font-mono text-[10px] font-medium text-stone-700 transition hover:border-stone-500 hover:text-stone-900"
                      >
                        ← Back to report
                      </button>
                    )}
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${
                        isPending
                          ? "border-amber-200 bg-amber-50 text-amber-900"
                          : state.ok
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : state.error
                              ? "border-rose-200 bg-rose-50 text-rose-800"
                              : "border-stone-200 bg-[#FAF9F6] text-stone-700"
                      }`}
                    >
                      {isPending
                        ? `STEP ${String(displayedStep).padStart(2, "0")} / 04`
                        : state.ok
                          ? "AWAITING HUMAN GATE"
                          : state.error
                            ? "NEEDS ATTENTION"
                            : "STANDBY"}
                    </span>
                  </div>
                </div>

                <ol className={`space-y-2 ${showExecution ? "text-sm" : "text-xs"}`} aria-live="polite">
                  {PIPELINE_STEPS.map(([num, label], index) => {
                    const status = stepStatuses[index];
                    const completed = status === "completed";
                    const running = status === "running";
                    const failed = status === "failed";
                    const waitingForHuman = index === 4 && state.ok;
                    const statusLabel = completed
                      ? "COMPLETED ✓"
                      : running
                        ? "RUNNING..."
                        : failed
                          ? "FAILED"
                          : waitingForHuman
                            ? "AWAITING HUMAN"
                            : index === 4
                              ? "LOCKED"
                              : index === 0
                                ? "READY →"
                                : "QUEUED";

                    return (
                      <li
                        key={num}
                        className={`flex items-center justify-between gap-3 rounded-xl border transition-colors duration-300 ${
                          showExecution ? "px-4 py-3 sm:px-5" : "px-3 py-2"
                        } ${
                          completed
                            ? "border-emerald-200 bg-emerald-50/80 text-emerald-900"
                            : running
                              ? "border-amber-300 bg-amber-50 text-amber-950"
                              : failed
                                ? "border-rose-200 bg-rose-50 text-rose-900"
                                : waitingForHuman
                                  ? "border-amber-200 bg-amber-50/60 text-amber-900"
                                  : "border-stone-200/80 bg-[#FAF9F6] text-stone-700"
                        }`}
                      >
                        <span className="min-w-0">
                          <span
                            className={`mr-2 inline-flex w-5 justify-center font-mono ${
                              running
                                ? "font-bold text-amber-700"
                                : completed
                                  ? "text-emerald-700"
                                  : "text-stone-400"
                            }`}
                          >
                            {running ? "→" : completed ? "✓" : num}
                          </span>
                          {label}
                        </span>
                        <span
                          aria-live={running ? "polite" : undefined}
                          className={`shrink-0 font-mono text-[10px] ${
                            completed
                              ? "font-semibold text-emerald-800"
                              : running
                                ? "font-semibold text-amber-900"
                                : failed
                                  ? "font-semibold text-rose-800"
                                  : "text-stone-500"
                          }`}
                        >
                          {statusLabel}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>

            <div className={showExecution ? "space-y-4 md:col-span-7" : "space-y-4"}>
              {showExecution && state.error && (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900"
                >
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-rose-700">
                    Verification stopped
                  </p>
                  <h2 className="mt-2 text-lg font-semibold">
                    {failedStepIndex >= 0
                      ? `Step ${String(failedStepIndex + 1).padStart(2, "0")} failed`
                      : "Could not complete verification"}
                  </h2>
                  {failedStepIndex >= 0 && (
                    <p className="mt-1 text-rose-800">
                      {PIPELINE_STEPS[failedStepIndex][1]}
                    </p>
                  )}
                  <p className="mt-3">{state.error}</p>
                </div>
              )}

              {showExecution && isPending && (
                <div
                  aria-live="polite"
                  className="rounded-2xl border border-amber-200 bg-white p-6 shadow-2xs sm:p-8"
                >
                  {runningStepIndex >= 0 ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-amber-800">
                          Currently running · Step {String(runningStepIndex + 1).padStart(2, "0")} of
                          {" "}04
                        </p>
                        <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-mono text-[10px] font-semibold uppercase text-amber-900">
                          <span className="size-2 animate-pulse rounded-full bg-amber-600" />
                          Running
                        </span>
                      </div>
                      <h2 className="font-editorial mt-5 text-2xl font-medium text-stone-900">
                        {PIPELINE_STEPS[runningStepIndex][1]}
                      </h2>
                      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-600">
                        {PIPELINE_STEP_DETAILS[runningStepIndex]}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-amber-800">
                        Step {String(lastCompletedStepIndex + 1).padStart(2, "0")} completed
                      </p>
                      <h2 className="font-editorial mt-3 text-2xl font-medium text-stone-900">
                        Moving to the next step
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-stone-600">
                        The pipeline is preparing the next verification stage.
                      </p>
                    </>
                  )}
                </div>
              )}

              {state.ok && state.result ? (
                <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-widest text-stone-400">
                        Verified Intake Dossier
                      </span>
                      <h2 className="font-editorial text-xl font-medium text-stone-900">
                        Queued at Human Gate
                      </h2>
                    </div>
                    <span className="rounded-full border border-stone-900 bg-stone-900 px-3 py-0.5 font-mono text-[10px] font-semibold uppercase text-white">
                      {state.result.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3">
                      <div className="font-mono text-[10px] text-stone-400">PROVIDERS</div>
                      <div className="mt-1 font-mono text-stone-800">
                        {state.result.researchProvider} / {state.result.reasoningProvider}
                      </div>
                    </div>
                    <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3">
                      <div className="font-mono text-[10px] text-stone-400">PROPOSED ACTION</div>
                      <div className="mt-1 font-mono text-stone-900 font-semibold">
                        {state.result.recommendedAction}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="text-stone-500">AI CONFIDENCE SCORE</span>
                      <span className="font-semibold text-stone-900">
                        {Math.round(state.result.confidenceScore * 100)}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="h-full rounded-full bg-stone-900 transition-all"
                        style={{ width: `${Math.round(state.result.confidenceScore * 100)}%` }}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3.5 text-xs leading-relaxed text-stone-700">
                    <div className="mb-1 font-mono text-[10px] uppercase text-stone-400">
                      Verification Summary
                    </div>
                    {state.result.summary}
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <div className="font-mono text-[10px] uppercase text-stone-500">
                        Extracted Claims ({state.result.extractedClaims.length})
                      </div>
                      <ul className="mt-1 space-y-1 text-stone-700">
                        {state.result.extractedClaims.map((claim, idx) => (
                          <li
                            key={idx}
                            className="rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-1.5"
                          >
                            • {claim}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <div className="font-mono text-[10px] uppercase text-stone-500">
                        Contradictions Flagged ({state.result.contradictions.length})
                      </div>
                      {state.result.contradictions.length === 0 ? (
                        <p className="mt-1 font-mono text-[11px] text-stone-500">
                          0 source contradictions detected.
                        </p>
                      ) : (
                        <ul className="mt-1 space-y-1 text-stone-800">
                          {state.result.contradictions.map((c, idx) => (
                            <li
                              key={idx}
                              className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5"
                            >
                              ! {c}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {state.result.citations.length > 0 && (
                      <div>
                        <div className="font-mono text-[10px] uppercase text-stone-500">
                          Corroborated Citations ({state.result.citationsCount})
                        </div>
                        <ul className="mt-1 space-y-1.5">
                          {state.result.citations.map((cit, idx) => (
                            <li
                              key={idx}
                              className="rounded-lg border border-stone-200 bg-[#FAF9F6] p-2.5 text-[11px]"
                            >
                              <a
                                href={cit.url}
                                target="_blank"
                                rel="noreferrer"
                                className="font-medium text-stone-900 underline underline-offset-4"
                              >
                                {cit.title}
                              </a>
                              <div className="mt-0.5 font-mono text-[10px] text-stone-500">
                                {cit.domain} · {cit.sourceType}
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-800">
                      PROOF-OF-RESOLUTION GATE · LOCKED
                    </div>
                    <p className="mt-1 text-stone-700">{state.result.resolutionGatePreview.reason}</p>
                    <Link
                      href="/incidents"
                      className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-800 to-amber-700 px-4 py-1.5 text-xs font-semibold text-white transition hover:from-amber-900 hover:to-amber-800"
                    >
                      Approve & Attach Proof in Governance Gate →
                    </Link>
                  </div>
                </div>
              ) : showExecution ? (
                !isPending &&
                !state.error && (
                  <div className="rounded-2xl border border-stone-200 bg-white p-6 text-sm text-stone-600">
                    Verification finished without returning a dossier. Return to the report and try
                    again.
                  </div>
                )
              ) : (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-white/70 p-6 text-center text-xs text-stone-500">
                  Load a sample scenario or submit a hazard report on the left to execute live web
                  corroboration and AI claim extraction.
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-stone-200 bg-white p-8 font-mono text-xs text-stone-500">
          Loading Ingest workspace...
        </div>
      }
    >
      <DiscoverInner />
    </Suspense>
  );
}
