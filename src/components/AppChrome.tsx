"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { AstraChatbot } from "@/components/AstraChatbot";

const PIPELINE_NAV = [
  { href: "/dashboard", label: "Room", icon: "⌂" },
  { href: "/discover", label: "Ingest", icon: "+" },
  { href: "/trace", label: "Agent Trace", icon: "⚡" },
  { href: "/incidents", label: "Governance Gate", icon: "⛨" },
];

const EXECUTION_NAV = [
  { href: "/board", label: "Tracker Board", icon: "☷" },
  { href: "/", label: "Welcome & Terms", icon: "◈" },
];

const SUB_AGENTS = [
  "01 Discover",
  "02 SSRF Guard",
  "03 Olostep",
  "04 AI Critic",
  "05 Human Gate",
  "06 Proof Lock",
];

export function SuperMcpMark({ warm = false }: { warm?: boolean }) {
  return (
    <span
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border shadow-xs transition-colors ${
        warm
          ? "border-amber-900/20 bg-gradient-to-br from-amber-600 to-amber-800 text-amber-50"
          : "border-amber-900/20 bg-gradient-to-br from-amber-600 to-amber-800 text-amber-50"
      }`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-4 w-4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 3L4 7v5c0 5 3.4 9.4 8 10.5 4.6-1.1 8-5.5 8-10.5V7l-8-4z" />
        <path d="M9.5 12.2l1.8 1.8 3.7-3.8" />
      </svg>
    </span>
  );
}

function subscribeTerms(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("supermcp-terms-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("supermcp-terms-change", callback);
  };
}

function getTermsSnapshot() {
  try {
    return window.localStorage.getItem("supermcp_terms_accepted") === "true";
  } catch {
    return true;
  }
}

function getTermsServerSnapshot() {
  return true;
}

export function AppChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isWelcome = pathname === "/";
  const termsAccepted = useSyncExternalStore(
    subscribeTerms,
    getTermsSnapshot,
    getTermsServerSnapshot
  );

  if (isWelcome) {
    return (
      <div className="min-h-screen bg-[#F8F6F1] text-stone-900">
        {children}
        <AstraChatbot />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F6F1] text-stone-900 selection:bg-stone-900 selection:text-white">
      {/* Row 1: Top Executive Header */}
      <header className="sticky top-0 z-40 border-b border-stone-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <SuperMcpMark warm />
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-editorial text-lg font-semibold tracking-tight text-stone-900">
                    SUPER-MCP
                  </span>
                  <span className="rounded border border-stone-200 bg-stone-50 px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wider text-stone-600">
                    Autonomous Agent
                  </span>
                </div>
                <p className="hidden sm:block text-[10px] text-stone-500">
                  Community Intelligence to Verified Resolution · Proof-of-Resolution Governance
                </p>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-2 rounded-full border border-stone-200 bg-[#FAF9F6] px-3 py-1">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-800 text-[10px] font-semibold text-white">
                OP
              </span>
              <div className="leading-tight">
                <div className="text-[11px] font-semibold text-stone-900">Civic Operator</div>
                <div className="text-[9px] text-stone-500">Supabase Connected</div>
              </div>
            </div>

            <div className="hidden md:flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-[11px] font-medium text-stone-700">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-emerald-600 font-mono text-[9px] font-bold text-emerald-700">
                100
              </span>
              <span>Proof Locked</span>
            </div>

            <Link
              href="/"
              className="rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-[11px] font-medium text-stone-700 transition hover:border-stone-400 hover:text-stone-950"
            >
              Terms & Gate
            </Link>
          </div>
        </div>

        {/* Row 2: Live Agent + Sub-Agents Strip */}
        <div className="border-t border-stone-200/70 bg-[#FAF9F6]">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-1.5 sm:px-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/80 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
              <span>Proof-of-Resolution Agent</span>
              <span className="hidden sm:inline text-emerald-700/70">
                | Guarding civic truth & holding closure gate
              </span>
            </div>

            <div className="hidden lg:flex items-center gap-1.5 text-[10px]">
              <span className="font-mono uppercase tracking-wider text-stone-400 mr-1">
                Pipeline:
              </span>
              {SUB_AGENTS.map((stage) => (
                <span
                  key={stage}
                  className="rounded-md border border-stone-200 bg-white px-2 py-0.5 font-mono text-stone-600"
                >
                  {stage}
                </span>
              ))}
            </div>
          </div>
        </div>

        {!termsAccepted && (
          <div className="border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-900">
            <span>You opened a workspace route directly. </span>
            <Link href="/" className="font-semibold underline underline-offset-4">
              Review & accept Terms on the Welcome Page →
            </Link>
          </div>
        )}
      </header>

      {/* Mobile Nav Bar (< lg) */}
      <nav
        aria-label="Mobile workspace navigation"
        className="flex lg:hidden items-center gap-1.5 overflow-x-auto border-b border-stone-200 bg-white px-4 py-2"
      >
        {[...PIPELINE_NAV, ...EXECUTION_NAV].map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "bg-stone-900 text-white"
                  : "border border-stone-200 bg-[#FAF9F6] text-stone-700"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Main Split Shell: Left Sidebar + Right Content */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 gap-6 px-4 py-6 sm:px-6">
        <aside className="hidden lg:flex w-60 shrink-0 flex-col justify-between">
          <div className="space-y-6">
            <div>
              <p className="px-3 font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-400">
                Agent Pipeline
              </p>
              <nav className="mt-2 space-y-1">
                {PIPELINE_NAV.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                        active
                          ? "bg-stone-950 text-white shadow-sm"
                          : "text-stone-700 hover:bg-white hover:text-stone-950"
                      }`}
                    >
                      <span className="font-mono text-xs opacity-75">{item.icon}</span>
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div>
              <p className="px-3 font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-400">
                Execution & Truth
              </p>
              <nav className="mt-2 space-y-1">
                {EXECUTION_NAV.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                        active
                          ? "bg-stone-950 text-white shadow-sm"
                          : "text-stone-700 hover:bg-white hover:text-stone-950"
                      }`}
                    >
                      <span className="font-mono text-xs opacity-75">{item.icon}</span>
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </div>

          {/* Bottom Sidebar Cards matching reference screenshot */}
          <div className="space-y-3 pt-6">
            <div className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-800 text-[10px] font-semibold text-white">
                  OP
                </span>
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-stone-900">
                    Human Operator
                  </div>
                  <div className="truncate font-mono text-[10px] text-stone-500">
                    HITL Gate Authority
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-stone-900">
                  6 Pipeline Stages Active
                </span>
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
              </div>
              <p className="mt-1 font-mono text-[10px] leading-relaxed text-stone-500">
                Discover → SSRF → Olostep → Critic → Gate → Resolve
              </p>
            </div>
          </div>
        </aside>

        <div className="min-w-0 flex-1 pb-12">{children}</div>
      </div>

      {/* Bottom Status Telemetry Bar */}
      <footer className="sticky bottom-0 z-30 border-t border-stone-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-1.5 text-[10px] font-mono text-stone-500 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            <span className="font-semibold text-stone-800">
              Proof-of-Resolution Engine Active
            </span>
            <span className="hidden sm:inline text-stone-400">
              | Two-Lock Closure Enforcement Enabled
            </span>
          </div>
          <div className="hidden md:flex items-center gap-4">
            <span className="text-sky-700">Governance Gate: Armed</span>
            <span className="text-emerald-700">SSRF Guard: Active</span>
            <span className="text-amber-800">6 Stages Live</span>
            <span className="text-stone-700">Astra RAG: Ready</span>
          </div>
        </div>
      </footer>

      <AstraChatbot />
    </div>
  );
}
