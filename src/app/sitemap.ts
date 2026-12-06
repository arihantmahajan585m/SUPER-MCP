import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { supabaseRestSelect } from "@/lib/supabase/admin";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    "",
    "/dashboard",
    "/discover",
    "/board",
    "/trace",
    "/incidents",
    "/reports",
    "/status",
    "/access",
  ].map((path) => ({
    url: `${SITE_URL}${path || "/"}`,
    lastModified: new Date(),
    changeFrequency: path === "/board" || path === "/reports" ? "hourly" : "daily",
    priority: path === "" ? 1 : 0.7,
  }));

  const reports = await supabaseRestSelect<{ public_slug: string; published_at: string | null }>(
    "public_reports",
    "select=public_slug,published_at&is_published=eq.true&order=published_at.desc&limit=200"
  );

  const reportRoutes: MetadataRoute.Sitemap = reports.data.map((report) => ({
    url: `${SITE_URL}/reports/${report.public_slug}`,
    lastModified: report.published_at ? new Date(report.published_at) : new Date(),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticRoutes, ...reportRoutes];
}
