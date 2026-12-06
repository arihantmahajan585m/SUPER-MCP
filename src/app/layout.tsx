import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SUPER-MCP • Community Intelligence & Resolution",
  description: "Evidence-verified civic issue discovery, human approval gates, and proof-of-resolution tracking.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full dark antialiased`}
    >
      <body className="min-h-full flex flex-col bg-zinc-950 text-zinc-100">
        <header className="border-b border-zinc-800/90 bg-zinc-950/90">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3.5">
            <Link href="/" className="font-mono text-sm font-semibold tracking-wider text-emerald-400">
              SUPER-MCP
            </Link>
            <nav className="flex items-center gap-5 text-xs font-medium text-zinc-300">
              <Link href="/" className="hover:text-white transition">
                Hub
              </Link>
              <Link href="/discover" className="hover:text-emerald-400 transition">
                Discover
              </Link>
              <Link href="/incidents" className="hover:text-sky-400 transition">
                Incidents
              </Link>
              <Link href="/dashboard" className="hover:text-amber-400 transition">
                Dashboard
              </Link>
            </nav>
          </div>
        </header>
        <div className="flex-1">{children}</div>
      </body>
    </html>
  );
}
