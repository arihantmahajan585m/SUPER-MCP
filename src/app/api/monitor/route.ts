import { NextResponse } from "next/server";
import { OlostepResearchAdapter } from "@/lib/adapters/research";
import { resolveAndValidatePublicUrl } from "@/lib/security/dns-ssrf";
import { getSupabaseAdminClient, supabaseRestInsert } from "@/lib/supabase/admin";
import { getAuthenticatedOperator } from "@/lib/supabase/auth";

export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get("authorization") ?? "";
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Authorized Vercel Cron request required." }, { status: 401 });
  }
  return POST(req);
}

export async function POST(req: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get("authorization") ?? "";
  const isCronAuthorized = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

  const operator = isCronAuthorized ? null : await getAuthenticatedOperator();
  if (!isCronAuthorized && !operator?.isModerator) {
    return NextResponse.json(
      { error: "Authorized CRON_SECRET or Moderator session required." },
      { status: 401 }
    );
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase admin client unavailable." }, { status: 500 });
  }

  const { data: rules, error: rulesErr } = await admin
    .from("monitoring_rules")
    .select("*")
    .eq("is_active", true)
    .lte("next_check_at", new Date().toISOString())
    .order("next_check_at", { ascending: true })
    .limit(10);

  if (rulesErr) {
    return NextResponse.json({ error: rulesErr.message }, { status: 500 });
  }

  const results: Array<{ ruleId: string; incidentId: string; status: string }> = [];
  const adapter = new OlostepResearchAdapter();

  for (const rule of rules ?? []) {
    const targetUrl = String(rule.target_url ?? "").trim();
    if (!targetUrl) {
      results.push({ ruleId: rule.id, incidentId: rule.incident_id, status: "skipped_no_target_url" });
      continue;
    }

    const ssrf = await resolveAndValidatePublicUrl(targetUrl);
    if (!ssrf.valid || !ssrf.normalizedUrl) {
      results.push({ ruleId: rule.id, incidentId: rule.incident_id, status: "blocked_ssrf" });
      continue;
    }

    const { data: incident } = await admin
      .from("incidents")
      .select("title, description")
      .eq("id", rule.incident_id)
      .maybeSingle();

    const research = await adapter.investigateIncident({
      title: incident?.title ?? "Scheduled Monitoring Recheck",
      description: incident?.description ?? "Scheduled re-verification check",
      locationText: "Monitored Target URL",
      submittedUrls: [ssrf.normalizedUrl],
    });

    const now = new Date();
    const intervalMins = Number(rule.check_interval_minutes ?? 1440);
    const nextCheck = new Date(now.getTime() + intervalMins * 60 * 1000).toISOString();

    await admin
      .from("monitoring_rules")
      .update({ last_checked_at: now.toISOString(), next_check_at: nextCheck })
      .eq("id", rule.id);

    await supabaseRestInsert("evidence_items", {
      incident_id: rule.incident_id,
      submitted_by: operator?.userId ?? null,
      evidence_stage: "monitoring_update",
      media_type: "web_snapshot",
      extracted_claims: [
        `Scheduled recheck via ${research.provider}: ${research.citations.length} citation(s) refreshed.`,
      ],
      verification_status: research.citations.length > 0 ? "corroborated" : "inconclusive",
      captured_at: now.toISOString(),
    });

    await supabaseRestInsert("audit_logs", {
      actor_profile_id: operator?.userId ?? null,
      actor_type: isCronAuthorized ? "system_worker" : "user",
      entity_table: "monitoring_rules",
      entity_id: rule.id,
      action: "monitoring_recheck_executed",
      after_state: {
        incidentId: rule.incident_id,
        provider: research.provider,
        citations: research.citations.length,
      },
    });

    results.push({ ruleId: rule.id, incidentId: rule.incident_id, status: "rechecked" });
  }

  return NextResponse.json({
    ok: true,
    checkedCount: results.length,
    results,
  });
}
