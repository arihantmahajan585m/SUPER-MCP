"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SuperMcpMark } from "@/components/AppChrome";

const METRICS = [
  { value: "100%", label: "Proof Enforced", valueClass: "text-emerald-700" },
  { value: "6", label: "Pipeline Stages", valueClass: "text-amber-700" },
  { value: "0", label: "Unverified Closures", valueClass: "text-rose-600" },
  { value: "RAG", label: "Astra AI Online", valueClass: "text-indigo-700" },
];

const WHY_FEATURES = [
  {
    code: "01",
    title: "Structured Intake & SSRF Guard",
    description:
      "Standardizes hazard category, location, and public reference URLs while blocking loopback, private IPv4, and internal metadata endpoints before any fetch executes.",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8">
        <path d="M12 3l7 4v5c0 4.5-3 8.5-7 9.5-4-1-7-5-7-9.5V7l7-4z" />
        <path d="M9 12h6" />
      </svg>
    ),
  },
  {
    code: "02",
    title: "Live Web Corroboration",
    description:
      "Runs Olostep search and crawl workflows across municipal notices, civic portals, and local reports to ground every citizen claim in verifiable public citations.",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-700",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8">
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-3.5-3.5" />
      </svg>
    ),
  },
  {
    code: "03",
    title: "Contradiction & Claim Critic",
    description:
      "Structured AI reasoning extracts atomic claims, compares external sources, surfaces contradictions, and assigns a calibrated confidence score before triage.",
    badgeClass: "border-violet-200 bg-violet-50 text-violet-700",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8">
        <path d="M12 3v18M5 7h14M6 7l-2 5h4l-2-5zm12 0l-2 5h4l-2-5z" />
      </svg>
    ),
  },
  {
    code: "04",
    title: "Human Governance Gate",
    description:
      "Strict human-in-the-loop checkpoint. AI proposals stay quarantined in pending_approval—no external routing or escalation executes until a human operator decides.",
    badgeClass: "border-rose-200 bg-rose-50 text-rose-700",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8">
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 018 0v4" />
      </svg>
    ),
  },
  {
    code: "05",
    title: "Proof-of-Resolution Lock",
    description:
      "Domain-level state lock refuses to mark any incident resolved on text claims alone. Closure requires verified post-remediation evidence plus approved human sign-off.",
    badgeClass: "border-sky-200 bg-sky-50 text-sky-700",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8">
        <path d="M9 12l2 2 4-4" />
        <circle cx="12" cy="12" r="9" />
      </svg>
    ),
  },
  {
    code: "06",
    title: "Astra RAG & Immutable Audit",
    description:
      "Every intake, AI run, approval, and proof is logged to PostgreSQL—and Astra RAG lets operators query live incidents and guardrails with grounded citations.",
    badgeClass: "border-teal-200 bg-teal-50 text-teal-700",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8">
        <path d="M4 19h16M7 15V9m5 6V5m5 10v-4" />
      </svg>
    ),
  },
];

const PIPELINE_STAGES = [
  { step: "01", title: "Discover", summary: "Standardized hazard, location & SSRF-safe URL intake" },
  { step: "02", title: "Investigate", summary: "Olostep searches & crawls public civic records" },
  { step: "03", title: "Verify", summary: "AI extracts claims & flags source contradictions" },
  { step: "04", title: "Coordinate", summary: "Human gate approves or rejects proposed action" },
  { step: "05", title: "Monitor", summary: "Rechecks track regressions & field updates" },
  { step: "06", title: "Resolve", summary: "Unlocks only with verified post-fix proof" },
];

const TERMS_CLAUSES = [
  {
    title: "1. System Scope & Prototype Notice",
    body: "SUPER-MCP is an evidence-verified civic intelligence and problem-resolution platform engineered for verifiable infrastructure accountability. It ingests local hazard reports, corroborates public web records via Olostep, evaluates claims using structured AI reasoning, and enforces human approval checkpoints prior to resolution.",
  },
  {
    title: "2. Human Governance & Final Authority",
    body: "Human operators maintain absolute governance authority over all incident actions. AI-generated recommendations (including assign_organization, request_more_evidence, and schedule_monitoring) are strictly proposals held in pending_approval until an authorized reviewer explicitly approves or rejects them.",
  },
  {
    title: "3. Strict Proof-of-Resolution Enforcement",
    body: "No incident may be marked resolved solely because an AI agent or single reporter asserts completion. The domain state machine enforces a two-lock closure standard requiring both an approved governance decision and verified post-remediation proof_of_resolution evidence.",
  },
  {
    title: "4. SSRF Defense & Public Reference Boundary",
    body: "All submitted reference URLs pass through strict SSRF validation before research adapters execute. Private IPv4 ranges, loopback hosts, non-standard ports, and internal cloud metadata endpoints are blocked. Only public HTTP/HTTPS sources are inspected.",
  },
  {
    title: "5. Astra RAG & Demo Data Hygiene",
    body: "Every submission, AI assessment, governance approval, and closure proof is recorded in PostgreSQL audit_logs and indexed by Astra RAG for transparent Q&A. Do not submit sensitive personal credentials, private keys, or confidential citizen PII during demonstrations.",
  },
];

export function WelcomeGate() {
  const router = useRouter();
  const [termsExpanded, setTermsExpanded] = useState(true);
  const [agreed, setAgreed] = useState(false);
  const [entering, setEntering] = useState(false);

  function handleEnter() {
    if (!agreed || entering) return;
    setEntering(true);
    try {
      window.localStorage.setItem("supermcp_terms_accepted", "true");
      window.dispatchEvent(new Event("supermcp-terms-change"));
    } catch {
      // Ignore storage failures in restricted browser modes
    }
    router.push("/dashboard");
  }

  return (
    <div className="min-h-screen bg-[#F8F6F1] text-stone-900 selection:bg-amber-800 selection:text-white">
      {/* Warm editorial ambient wash matching the reference layout */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          backgroundImage:
            "radial-gradient(circle at 18% 8%, rgba(217,119,6,0.08) 0%, transparent 45%), radial-gradient(circle at 84% 12%, rgba(16,185,129,0.08) 0%, transparent 45%)",
        }}
      />

      {/* Top Minimal Header */}
      <header className="relative z-10 border-b border-stone-200/80 bg-[#F8F6F1]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-2.5">
            <SuperMcpMark warm />
            <span className="font-editorial text-lg font-semibold tracking-tight text-stone-900">
              SUPER-MCP
            </span>
            <span className="hidden sm:inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-800">
              Civic Proof-of-Resolution Agent
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("supermcp-toggle-astra"))}
              className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 font-mono text-[11px] font-medium text-amber-900 transition hover:border-amber-500 cursor-pointer"
            >
              ✦ Ask Astra
            </button>
            <span className="hidden sm:inline-flex rounded-full border border-stone-200 bg-white px-3 py-1 font-mono text-[11px] font-medium text-stone-600 shadow-2xs">
              National Hackathon Prototype
            </span>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-5xl px-5 pb-16 pt-12 sm:px-8 sm:pt-16">
        {/* Hero */}
        <section className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/90 px-3.5 py-1 text-[11px] font-medium text-emerald-800 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            Powered by Web Corroboration · Contradiction Critic · Astra RAG
          </div>

          <h1 className="font-editorial mt-6 text-4xl font-semibold tracking-tight text-stone-900 sm:text-6xl sm:leading-[1.06]">
            Civic Problems Kept
            <span className="block bg-gradient-to-r from-amber-800 via-amber-700 to-yellow-700 bg-clip-text text-transparent">
              Verified Until Resolved
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-stone-600 sm:text-base">
            Scattered local infrastructure reports get lost or closed without evidence. SUPER-MCP
            corroborates citizen reports against public records, flags contradictions with AI, and
            refuses to close any incident until a human decides and Proof of Resolution is recorded.
          </p>

          {/* 4 Colored Metric Cards */}
          <div className="mx-auto mt-8 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
            {METRICS.map((metric) => (
              <div
                key={metric.label}
                className="rounded-2xl border border-stone-200/90 bg-white px-4 py-4 shadow-[0_2px_10px_rgba(28,25,23,0.03)]"
              >
                <div className={`font-editorial text-2xl font-semibold ${metric.valueClass}`}>
                  {metric.value}
                </div>
                <div className="mt-1 text-[11px] font-medium text-stone-500">{metric.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 1: Why SUPER-MCP? */}
        <section id="why-super-mcp" className="mt-16 sm:mt-20">
          <div className="text-center">
            <h2 className="font-editorial text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
              Why SUPER-MCP?
            </h2>
            <p className="mt-2 text-xs text-stone-500 sm:text-sm">
              Built for cities, campuses, and communities that need verified proof—not premature
              ticket closures.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {WHY_FEATURES.map((feature) => (
              <article
                key={feature.code}
                className="group rounded-2xl border border-stone-200/90 bg-white p-6 shadow-[0_2px_10px_rgba(28,25,23,0.03)] transition-all hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border ${feature.badgeClass}`}
                  >
                    {feature.icon}
                  </div>
                  <span className="font-mono text-[11px] text-stone-400">{feature.code}</span>
                </div>
                <h3 className="mt-4 text-sm font-semibold tracking-tight text-stone-900">
                  {feature.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-stone-600">{feature.description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Section 2: How SUPER-MCP Works */}
        <section id="how-it-works" className="mt-16 sm:mt-20">
          <div className="text-center">
            <h2 className="font-editorial text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
              How SUPER-MCP Works
            </h2>
            <p className="mt-2 text-xs text-stone-500 sm:text-sm">
              A 6-stage deterministic & agentic pipeline operating with strict human-in-the-loop
              gates.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {PIPELINE_STAGES.map((stage) => (
              <div
                key={stage.step}
                className="rounded-2xl border border-stone-200/90 bg-white p-4 text-center shadow-[0_2px_10px_rgba(28,25,23,0.03)]"
              >
                <div className="font-mono text-[11px] font-semibold text-amber-700">
                  {stage.step}
                </div>
                <div className="mt-1.5 text-xs font-semibold text-stone-900">{stage.title}</div>
                <p className="mt-1.5 text-[11px] leading-snug text-stone-500">{stage.summary}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: Terms & Conditions Gate -> Enter the Platform */}
        <section id="terms-gate" className="mx-auto mt-14 max-w-2xl sm:mt-16">
          <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-[0_8px_30px_rgba(28,25,23,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-semibold text-stone-900">Terms & Conditions</h2>
                <span className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 font-mono text-[10px] text-stone-600">
                  Scroll to review (5 clauses)
                </span>
              </div>

              <button
                type="button"
                onClick={() => setTermsExpanded((prev) => !prev)}
                className="font-mono text-[11px] font-medium text-amber-800 transition hover:text-amber-950 cursor-pointer"
              >
                {termsExpanded ? "▲ Collapse" : "▼ Expand"}
              </button>
            </div>

            {termsExpanded && (
              <div className="mono-scroll mt-4 h-48 overflow-y-auto rounded-xl border border-stone-200 bg-stone-50/70 p-4 space-y-3.5 text-xs leading-relaxed text-stone-700">
                {TERMS_CLAUSES.map((clause) => (
                  <div key={clause.title}>
                    <p className="font-semibold text-stone-900">{clause.title}</p>
                    <p className="mt-1 text-stone-600">{clause.body}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 flex flex-col items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-stone-700 select-none">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="h-4 w-4 rounded border-stone-300 accent-amber-800 cursor-pointer"
                />
                <span>I have read and agree to the Terms & Conditions</span>
              </label>

              <button
                type="button"
                disabled={!agreed || entering}
                onClick={handleEnter}
                className={`inline-flex items-center justify-center gap-2 rounded-full px-7 py-2.5 text-xs font-semibold tracking-wide transition-all ${
                  agreed
                    ? "bg-gradient-to-r from-amber-800 to-amber-700 text-white shadow-md shadow-amber-900/15 hover:from-amber-900 hover:to-amber-800 cursor-pointer"
                    : "bg-stone-200 text-stone-500 cursor-not-allowed"
                }`}
              >
                <span>{entering ? "Entering Platform..." : "Enter the Platform"}</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-stone-200/80 bg-white/50 py-6 text-center text-[11px] font-mono text-stone-500">
        © 2026 SUPER-MCP Platform · Evidence-Verified Civic Resolution · National Hackathon
        Prototype
      </footer>
    </div>
  );
}
