"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { AstraChatbot } from "@/components/AstraChatbot";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Command", code: "01", accent: "from-emerald-400 to-teal-400" },
  { href: "/discover", label: "Discover", code: "02", accent: "from-sky-400 to-indigo-400" },
  { href: "/incidents", label: "Incidents", code: "03", accent: "from-amber-400 to-orange-400" },
];

export function SuperMcpMark({ warm = false }: { warm?: boolean }) {
  return (
    <span
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border shadow-sm transition-colors ${
        warm
          ? "border-amber-900/20 bg-gradient-to-br from-amber-700 to-amber-900 text-amber-50"
          : "border-emerald-400/40 bg-gradient-to-br from-emerald-500 to-teal-600 text-white"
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
        <AstraChatbot theme="light" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#060911] text-zinc-100 selection:bg-emerald-400 selection:text-zinc-950">
      {/* Subtle ambient color glow at top */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-80 opacity-45"
        style={{
          background:
            "radial-gradient(ellipse 70% 50% at 50% 0%, rgba(16,185,129,0.16), rgba(56,189,248,0.08) 50%, transparent 100%)",
        }}
      />

      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#060911]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <Link href="/" className="group flex items-center gap-2.5">
            <SuperMcpMark />
            <div className="flex flex-col">
              <span className="font-mono text-sm font-semibold tracking-wider text-white">
                SUPER-MCP
              </span>
              <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-400/90">
                Proof-of-Resolution Ops
              </span>
            </div>
          </Link>

          <nav
            aria-label="Platform navigation"
            className="flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-950/90 p-1"
          >
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? `bg-gradient-to-r ${item.accent} text-zinc-950 font-semibold shadow-sm`
                      : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
                  }`}
                >
                  <span
                    className={`font-mono text-[10px] ${
                      active ? "text-zinc-900/75" : "text-zinc-500"
                    }`}
                  >
                    {item.code}
                  </span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-mono text-emerald-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              HITL GATE ACTIVE
            </span>
            <Link
              href="/"
              className="rounded-full border border-zinc-800 px-3 py-1 text-[11px] font-mono text-zinc-300 transition hover:border-amber-400/50 hover:text-amber-300"
            >
              Welcome & Terms
            </Link>
          </div>
        </div>

        {!termsAccepted && (
          <div className="border-t border-amber-500/20 bg-amber-950/30 px-5 py-2 text-center text-xs text-amber-200">
            <span>You opened a workspace route directly. </span>
            <Link href="/" className="font-semibold text-amber-300 underline underline-offset-4">
              Review & accept Terms on the Welcome Page →
            </Link>
          </div>
        )}
      </header>

      <div className="relative z-10 flex-1">{children}</div>

      <footer className="relative z-10 border-t border-zinc-800/70 bg-[#060911] py-5">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 text-[11px] font-mono text-zinc-500 sm:px-8">
          <span>
            <span className="text-emerald-400">SUPER-MCP</span> · DISCOVER · INVESTIGATE · VERIFY ·
            RESOLVE
          </span>
          <span>ASTRA RAG + HUMAN GOVERNANCE + PROOF-OF-RESOLUTION</span>
        </div>
      </footer>

      <AstraChatbot theme="dark" />
    </div>
  );
}
