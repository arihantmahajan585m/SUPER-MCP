"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { GroqReasoningAdapter } from "@/lib/adapters/reasoning";
import { OlostepResearchAdapter, type ResearchCitation } from "@/lib/adapters/research";
import { canTransitionToResolved } from "@/lib/domain/incident";
import { resolveAndValidatePublicUrl } from "@/lib/security/dns-ssrf";
import {
  checkSlidingWindowRateLimit,
  extractClientIpFromHeaders,
} from "@/lib/security/rate-limit";
import { supabaseRestInsert } from "@/lib/supabase/admin";
import { getAuthenticatedOperator } from "@/lib/supabase/auth";
import { discoverIncidentSchema } from "@/lib/validation/incident-schema";

export interface DiscoverActionState {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
  result?: {
    incidentId?: string;
    persistedToDb: boolean;
    status: "coordinating";
    researchProvider: string;
    reasoningProvider: string;
    researchNotes?: string;
    citationsCount: number;
    citations: ResearchCitation[];
    extractedClaims: string[];
    contradictions: string[];
    recommendedAction: string;
    confidenceScore: number;
    summary: string;
    evidenceAttached: boolean;
    resolutionGatePreview: { allowed: boolean; reason?: string };
  };
}

export async function submitDiscoverIncident(
  _prevState: DiscoverActionState,
  formData: FormData
): Promise<DiscoverActionState> {
  const hdrs = await headers();
  const clientIp = extractClientIpFromHeaders(hdrs);
  const rl = checkSlidingWindowRateLimit({
    key: `discover:${clientIp}`,
    limit: 15,
    windowMs: 10 * 60 * 1000,
  });

  if (!rl.allowed) {
    return {
      ok: false,
      error: `Rate limit exceeded. Try again in ${rl.retryAfterSeconds}s.`,
    };
  }

  const parsed = discoverIncidentSchema.safeParse({
    title: formData.get("title"),
    category: formData.get("category"),
    locationText: formData.get("locationText"),
    description: formData.get("description"),
    referenceUrl: formData.get("referenceUrl"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: "Please fix the highlighted fields before submitting.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  if (parsed.data.referenceUrl) {
    const dnsCheck = await resolveAndValidatePublicUrl(parsed.data.referenceUrl);
    if (!dnsCheck.valid) {
      return {
        ok: false,
        error: dnsCheck.error ?? "Reference URL failed DNS SSRF validation.",
        fieldErrors: { referenceUrl: [dnsCheck.error ?? "Blocked URL target."] },
      };
    }
  }

  const storagePath = String(formData.get("storagePath") ?? "").trim() || null;
  const contentHash = String(formData.get("contentHash") ?? "").trim() || null;
  const uploadedMediaType = String(formData.get("mediaType") ?? "").trim();

  const operator = await getAuthenticatedOperator();
  const startedAt = new Date().toISOString();

  const research = await new OlostepResearchAdapter().investigateIncident({
    title: parsed.data.title,
    description: parsed.data.description,
    locationText: parsed.data.locationText,
    submittedUrls: parsed.data.referenceUrl ? [parsed.data.referenceUrl] : [],
  });

  const verification = await new GroqReasoningAdapter().verifyEvidence({
    title: parsed.data.title,
    description: parsed.data.description,
    citations: research.citations,
  });

  const completedAt = new Date().toISOString();

  const { data: incidentRows, error: incidentErr } = await supabaseRestInsert<{ id: string }>(
    "incidents",
    {
      reporter_id: operator?.userId ?? null,
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      severity: "medium",
      status: "coordinating",
    }
  );

  if (incidentErr || !incidentRows?.[0]?.id) {
    return {
      ok: false,
      error: incidentErr ?? "Failed to insert incident row into Supabase.",
    };
  }

  const incidentId = incidentRows[0].id;

  await supabaseRestInsert("incident_locations", {
    incident_id: incidentId,
    formatted_address: parsed.data.locationText,
  });

  const idempotencyKey = createHash("sha256")
    .update(`${incidentId}:${parsed.data.title}:${startedAt}`)
    .digest("hex");

  const { data: jobRows } = await supabaseRestInsert<{ id: string }>("research_jobs", {
    incident_id: incidentId,
    provider: research.provider,
    job_type: parsed.data.referenceUrl ? "scrape" : "search",
    query_payload: {
      title: parsed.data.title,
      locationText: parsed.data.locationText,
      referenceUrl: parsed.data.referenceUrl ?? null,
    },
    idempotency_key: idempotencyKey,
    status: "succeeded",
    attempt_count: 1,
    started_at: startedAt,
    completed_at: completedAt,
  });

  let primarySourceId: string | null = null;
  if (research.citations.length > 0) {
    const { data: insertedSources } = await supabaseRestInsert<{ id: string }>(
      "evidence_sources",
      research.citations.map((c) => ({
        incident_id: incidentId,
        source_type: c.sourceType,
        url: c.url,
        domain: c.domain,
        title: c.title,
        raw_excerpt: c.excerpt,
        reliability_score: 0.75,
      }))
    );
    if (insertedSources?.[0]?.id) {
      primarySourceId = insertedSources[0].id;
    }
  }

  const resolvedMediaType =
    storagePath && (uploadedMediaType === "image" || uploadedMediaType === "document")
      ? uploadedMediaType
      : parsed.data.referenceUrl
      ? "web_snapshot"
      : "text_claim";

  await supabaseRestInsert("evidence_items", {
    incident_id: incidentId,
    source_id: primarySourceId,
    submitted_by: operator?.userId ?? null,
    evidence_stage: "initial_report",
    media_type: resolvedMediaType,
    storage_path: storagePath,
    content_hash: contentHash,
    extracted_claims: verification.extractedClaims,
    verification_status: research.citations.length > 0 || storagePath ? "corroborated" : "pending",
    captured_at: storagePath ? startedAt : null,
  });

  if (parsed.data.referenceUrl) {
    await supabaseRestInsert("monitoring_rules", {
      incident_id: incidentId,
      target_url: parsed.data.referenceUrl,
      check_interval_minutes: 1440,
      is_active: true,
    });
  }

  const { data: runRows } = await supabaseRestInsert<{ id: string }>("agent_runs", {
    incident_id: incidentId,
    research_job_id: jobRows?.[0]?.id ?? null,
    provider: verification.provider,
    model_name:
      verification.provider === "groq"
        ? process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b"
        : "offline-mock-v1",
    run_purpose: "initial_verification",
    structured_output: verification,
    confidence_score: verification.confidenceScore,
  });

  await supabaseRestInsert("proposed_actions", {
    incident_id: incidentId,
    agent_run_id: runRows?.[0]?.id ?? null,
    action_type: verification.recommendedAction,
    rationale: verification.summary,
    action_payload: {
      extractedClaims: verification.extractedClaims,
      contradictions: verification.contradictions,
      confidenceScore: verification.confidenceScore,
    },
    status: "pending_approval",
  });

  await supabaseRestInsert("audit_logs", {
    actor_profile_id: operator?.userId ?? null,
    actor_type: "ai_agent",
    entity_table: "incidents",
    entity_id: incidentId,
    action: "incident_discovered_and_assessed",
    after_state: {
      status: "coordinating",
      researchProvider: research.provider,
      reasoningProvider: verification.provider,
      recommendedAction: verification.recommendedAction,
      evidenceAttached: Boolean(storagePath),
    },
  });

  revalidatePath("/discover");
  revalidatePath("/incidents");
  revalidatePath("/dashboard");
  revalidatePath("/trace");
  revalidatePath("/board");

  return {
    ok: true,
    result: {
      incidentId,
      persistedToDb: true,
      status: "coordinating",
      researchProvider: research.provider,
      reasoningProvider: verification.provider,
      researchNotes: research.notes,
      citationsCount: research.citations.length,
      citations: research.citations,
      extractedClaims: verification.extractedClaims,
      contradictions: verification.contradictions,
      recommendedAction: verification.recommendedAction,
      confidenceScore: verification.confidenceScore,
      summary: verification.summary,
      evidenceAttached: Boolean(storagePath),
      resolutionGatePreview: canTransitionToResolved({
        currentStatus: "coordinating",
        hasVerifiedProofOfResolution: false,
        hasHumanApproval: false,
      }),
    },
  };
}
