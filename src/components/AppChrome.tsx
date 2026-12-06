"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Command", code: "01" },
  { href: "/discover", label: "Discover", code: "02" },
  { href: "/incidents", label: "Incidents", code: "03" },
];

export function SuperMcpMark({ inverted = false }: { inverted?: boolean }) {
  return (
    <span
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
        inverted
          ? "border-zinc-900 bg-zinc-950 text-white"
          : "border-zinc-700 bg-white text-black"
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
    return <div className="min-h-screen bg-[#FAFAFA] text-zinc-950">{children}</div>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#050505] text-zinc-100 selection:bg-white selection:text-black">
      <header className="sticky top-0 z-40 border-b border-zinc-800/90 bg-[#050505]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <Link href="/" className="group flex items-center gap-2.5">
              <SuperMcpMark />
              <div className="flex flex-col">
                <span className="font-mono text-sm font-semibold tracking-wider text-white">
                  SUPER-MCP
                </span>
                <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                  Proof-of-Resolution Ops
                </span>
              </div>
            </Link>
          </div>

          <nav
            aria-label="Platform navigation"
            className="flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-950 p-1"
          >
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? "bg-white text-black shadow-sm"
                      : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
                  }`}
                >
                  <span
                    className={`font-mono text-[10px] ${
                      active ? "text-zinc-600" : "text-zinc-600"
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
            <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] font-mono text-zinc-400">
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              HITL GATE LOCKED
            </span>
            <Link
              href="/"
              className="rounded-full border border-zinc-800 px-3 py-1 text-[11px] font-mono text-zinc-400 transition hover:border-zinc-600 hover:text-white"
            >
              Welcome & Terms
            </Link>
          </div>
        </div>

        {!termsAccepted && (
          <div className="border-t border-zinc-800 bg-zinc-950 px-5 py-2 text-center text-xs text-zinc-300">
            <span>You bypassed the Welcome & Terms Gate. </span>
            <Link href="/" className="font-medium text-white underline underline-offset-4">
              Review & accept Terms on the Welcome Page →
            </Link>
          </div>
        )}
      </header>

      <div className="flex-1">{children}</div>

      <footer className="border-t border-zinc-900 bg-[#050505] py-5">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 text-[11px] font-mono text-zinc-500 sm:px-8">
          <span>SUPER-MCP · DISCOVER · INVESTIGATE · VERIFY · RESOLVE</span>
          <span>STRICT PROOF-OF-RESOLUTION & HUMAN APPROVAL GOVERNANCE</span>
        </div>
      </footer>
    </div>
  );
}
