import Link from "next/link";
import { Suspense } from "react";
import { formatCategoryLabel } from "@/lib/domain/incident";
import { supabaseRestSelect } from "@/lib/supabase/admin";

export const instant = false;

async function ReportsGallery() {
  const [reportsRes, incidentsRes] = await Promise.all([
    supabaseRestSelect<{
      incident_id: string;
      public_slug: string;
      summary_markdown: string | null;
      published_at: string | null;
    }>(
      "public_reports",
      "select=incident_id,public_slug,summary_markdown,published_at&is_published=eq.true&order=published_at.desc&limit=100"
    ),
    supabaseRestSelect<{ id: string; title: string; category: string; status: string }>(
      "incidents",
      "select=id,title,category,status"
    ),
  ]);

  const incidents = new Map(incidentsRes.data.map((incident) => [incident.id, incident]));

  return (
    <main className="space-y-6">
      <div className="border-b border-stone-200 pb-5">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-500">
          Public ledger
        </p>
        <h1 className="font-editorial mt-1 text-3xl font-medium tracking-tight text-stone-900">
          Proof-of-Resolution Certificates
        </h1>
        <p className="mt-1 max-w-2xl text-xs text-stone-600">
          Shareable, published certificates created only after both human approval and corroborated
          post-remediation evidence unlock closure.
        </p>
      </div>

      {reportsRes.error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 font-mono text-xs text-rose-900">
          {reportsRes.error}
        </div>
      )}

      {reportsRes.data.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center space-y-3">
          <p className="text-sm font-medium text-stone-700">
            No verified certificates have been published yet.
          </p>
          <Link
            href="/discover?demo=storm-drain"
            className="inline-block rounded-full bg-gradient-to-r from-amber-800 to-amber-700 px-5 py-2 text-xs font-semibold text-white"
          >
            Ingest a demo hazard →
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {reportsRes.data.map((report) => {
            const incident = incidents.get(report.incident_id);
            return (
              <Link
                key={report.public_slug}
                href={`/reports/${report.public_slug}`}
                className="block rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs transition hover:border-emerald-400 hover:shadow-sm"
              >
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-emerald-800">
                  Verified certificate
                </span>
                <h2 className="font-editorial mt-3 text-xl font-medium tracking-tight text-stone-900">
                  {incident?.title ?? report.public_slug}
                </h2>
                <p className="mt-1 font-mono text-[11px] text-stone-500">
                  {incident ? formatCategoryLabel(incident.category) : "Civic incident"} ·{" "}
                  {report.published_at
                    ? new Date(report.published_at).toLocaleDateString()
                    : "Published"}
                </p>
                <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-stone-600">
                  {report.summary_markdown?.replace(/^#.*$/m, "").trim() ||
                    "Two-lock Proof of Resolution recorded."}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}

export default function ReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-stone-200 bg-white p-8 font-mono text-xs text-stone-500">
          Loading public certificates...
        </div>
      }
    >
      <ReportsGallery />
    </Suspense>
  );
}
