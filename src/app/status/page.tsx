import Link from "next/link";
import { Suspense } from "react";
import { checkCrustdataContext, checkCyberwaveZone } from "@/lib/adapters/sponsors";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const instant = false;

async function StatusContent() {
  const admin = getSupabaseAdminClient();
  let database: "connected" | "unconfigured" | "error" = admin ? "connected" : "unconfigured";
  let incidentCount = 0;
  let certificateCount = 0;

  if (admin) {
    const [{ error, count }, reports] = await Promise.all([
      admin.from("incidents").select("id", { count: "exact", head: true }),
      admin.from("public_reports").select("id", { count: "exact", head: true }).eq("is_published", true),
    ]);
    if (error) database = "error";
    incidentCount = count ?? 0;
    certificateCount = reports.count ?? 0;
  }

  const [crustdata, cyberwave] = await Promise.all([
    checkCrustdataContext("Municipal utility civic response"),
    checkCyberwaveZone("Municipal utility civic response"),
  ]);

  const rows = [
    { name: "PostgreSQL / Supabase", status: database, detail: `${incidentCount} incidents in ledger` },
    {
      name: "Olostep research",
      status: process.env.OLOSTEP_API_KEY?.trim() ? "connected" : "unconfigured",
      detail: "Public web corroboration adapter",
    },
    {
      name: "Groq reasoning",
      status: process.env.GROQ_API_KEY?.trim() ? "connected" : "unconfigured",
      detail: "Claim extraction & contradiction critic",
    },
    { name: "Crustdata", status: crustdata.status, detail: crustdata.note },
    { name: "Cyberwave", status: cyberwave.status, detail: cyberwave.note },
    {
      name: "Public certificates",
      status: certificateCount > 0 ? "connected" : "standby",
      detail: `${certificateCount} published Proof-of-Resolution record(s)`,
    },
  ];

  return (
    <main className="space-y-6">
      <div className="border-b border-stone-200 pb-5">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-500">
          Production pulse
        </p>
        <h1 className="font-editorial mt-1 text-3xl font-medium tracking-tight text-stone-900">
          System Status
        </h1>
        <p className="mt-1 max-w-2xl text-xs text-stone-600">
          Live adapter health without exposing secrets. Use this page to confirm Vercel environment
          wiring after each deploy.
        </p>
      </div>

      <div className="grid gap-3">
        {rows.map((row) => (
          <div
            key={row.name}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-4"
          >
            <div>
              <div className="text-sm font-semibold text-stone-900">{row.name}</div>
              <p className="mt-0.5 text-[11px] text-stone-500">{row.detail}</p>
            </div>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                row.status === "connected"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : row.status === "error" || row.status === "restricted"
                    ? "border-rose-200 bg-rose-50 text-rose-800"
                    : "border-stone-200 bg-stone-50 text-stone-600"
              }`}
            >
              {row.status}
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3 text-xs">
        <Link href="/api/health" className="rounded-full border border-stone-300 bg-white px-4 py-2">
          Machine health JSON
        </Link>
        <Link href="/reports" className="rounded-full border border-stone-300 bg-white px-4 py-2">
          Certificates
        </Link>
      </div>
    </main>
  );
}

export default function StatusPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-stone-200 bg-white p-8 font-mono text-xs text-stone-500">
          Checking adapter health...
        </div>
      }
    >
      <StatusContent />
    </Suspense>
  );
}
