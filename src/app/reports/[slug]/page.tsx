import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PrintCertificateButton } from "@/components/PrintCertificateButton";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const admin = getSupabaseAdminClient();
  if (!admin) return { title: "Proof Certificate" };
  const { data: report } = await admin
    .from("public_reports")
    .select("incident_id, public_slug")
    .eq("public_slug", slug)
    .eq("is_published", true)
    .maybeSingle();
  if (!report) return { title: "Certificate not found" };
  const { data: incident } = await admin
    .from("incidents")
    .select("title")
    .eq("id", report.incident_id)
    .maybeSingle();
  const title = incident?.title ?? "Verified civic resolution";
  return {
    title,
    description: `Verified Proof-of-Resolution certificate published by ${SITE_NAME}.`,
    alternates: { canonical: `${SITE_URL}/reports/${slug}` },
  };
}

async function ReportContent({ slug }: { slug: string }) {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 font-mono text-xs text-stone-600">
        Supabase configuration missing.
      </div>
    );
  }

  const { data: report } = await admin
    .from("public_reports")
    .select("*")
    .eq("public_slug", slug)
    .eq("is_published", true)
    .maybeSingle();

  if (!report) {
    notFound();
  }

  const [{ data: incident }, { data: location }, { data: evidence }, { data: sources }] =
    await Promise.all([
      admin.from("incidents").select("*").eq("id", report.incident_id).maybeSingle(),
      admin
        .from("incident_locations")
        .select("formatted_address")
        .eq("incident_id", report.incident_id)
        .maybeSingle(),
      admin
        .from("evidence_items")
        .select("*")
        .eq("incident_id", report.incident_id)
        .order("created_at", { ascending: true }),
      admin
        .from("evidence_sources")
        .select("*")
        .eq("incident_id", report.incident_id),
    ]);

  if (!incident) {
    notFound();
  }

  const proofItems = (evidence ?? []).filter(
    (e) => e.evidence_stage === "proof_of_resolution"
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "DigitalDocument",
    name: incident.title,
    datePublished: report.published_at,
    identifier: report.public_slug,
    publisher: SITE_NAME,
  };

  return (
    <main className="mx-auto max-w-4xl space-y-6 print:max-w-none">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
        <div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 font-mono text-[10px] font-semibold uppercase text-emerald-800">
            ✓ Verified Proof-of-Resolution Certificate
          </span>
          <h1 className="font-editorial mt-2 text-3xl font-medium tracking-tight text-stone-900">
            {incident.title}
          </h1>
          <p className="mt-1 font-mono text-xs text-stone-500">
            LOCATION: {location?.formatted_address ?? "Unspecified"} · PUBLISHED:{" "}
            {report.published_at ? new Date(report.published_at).toLocaleString() : "Verified"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 print:hidden">
          <Link
            href={`/incidents/${incident.id}`}
            className="rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-800 hover:border-stone-500"
          >
            View case file
          </Link>
          <PrintCertificateButton />
        </div>
      </div>

      <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs space-y-4">
        <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-400">
          Original Hazard Report
        </div>
        <p className="text-sm leading-relaxed text-stone-700">{incident.description}</p>
        <div className="flex flex-wrap gap-3 font-mono text-[11px] text-stone-500">
          <span>ID: {incident.id}</span>
          <span>CATEGORY: {incident.category}</span>
          <span>STATUS: {incident.status.toUpperCase()}</span>
        </div>
      </section>

      <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6 space-y-3">
        <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-emerald-800">
          Post-Remediation Proof Evidence ({proofItems.length})
        </div>
        {proofItems.map((item) => (
          <div
            key={item.id}
            className="rounded-xl border border-emerald-200 bg-white p-4 space-y-2 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-stone-500">
              <span>MEDIA: {item.media_type}</span>
              {item.content_hash && <span>SHA-256: {item.content_hash}</span>}
            </div>
            {(Array.isArray(item.extracted_claims) ? item.extracted_claims : []).map(
              (c: string, i: number) => (
                <p key={i} className="text-stone-800">
                  {c}
                </p>
              )
            )}
            {item.storage_path && (
              <a
                href={`/api/evidence/view?path=${encodeURIComponent(item.storage_path)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-block font-mono text-[11px] font-semibold text-emerald-900 underline underline-offset-4"
              >
                View Signed Proof Artifact ↗
              </a>
            )}
          </div>
        ))}
      </section>

      {sources && sources.length > 0 && (
        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs space-y-3">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-stone-400">
            Corroborated Web Citations ({sources.length})
          </div>
          <ul className="space-y-2 text-xs">
            {sources.map((src) => (
              <li key={src.id} className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3">
                {src.url ? (
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-stone-900 underline underline-offset-4"
                  >
                    {src.title || src.url}
                  </a>
                ) : (
                  <span className="font-medium text-stone-900">{src.title}</span>
                )}
                <div className="mt-0.5 font-mono text-[10px] text-stone-500">
                  {src.domain} · {src.source_type}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

export default async function PublicReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-stone-200 bg-white p-8 font-mono text-xs text-stone-500">
          Loading Proof-of-Resolution Certificate...
        </div>
      }
    >
      <ReportContent slug={slug} />
    </Suspense>
  );
}
