import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { GroqReasoningAdapter } from "@/lib/adapters/reasoning";
import { OlostepResearchAdapter, type ResearchCitation } from "@/lib/adapters/research";
import { canTransitionToResolved } from "@/lib/domain/incident";
import type { DiscoverActionState } from "@/lib/domain/discover";
import { resolveAndValidatePublicUrl } from "@/lib/security/dns-ssrf";
import {
  checkSlidingWindowRateLimit,
  extractClientIpFromHeaders,
} from "@/lib/security/rate-limit";
import { supabaseRestInsert } from "@/lib/supabase/admin";
import { getAuthenticatedOperator } from "@/lib/supabase/auth";
import { discoverIncidentSchema } from "@/lib/validation/incident-schema";

type PipelineProgress = (step: number, status: "running" | "completed") => void;

function failure(error: string, fieldErrors?: Record<string, string[]>): DiscoverActionState {
  return { ok: false, error, fieldErrors };
}

export async function runDiscoverPipeline(
  formData: FormData,
  requestHeaders: Headers,
  reportProgress: PipelineProgress = () => undefined
): Promise<DiscoverActionState> {
  const clientIp = extractClientIpFromHeaders(requestHeaders);
  const rateLimit = checkSlidingWindowRateLimit({
    key: `discover:${clientIp}`,
    limit: 15,
    windowMs: 10 * 60 * 1000,
  });

  if (!rateLimit.allowed) {
    return failure(`Rate limit exceeded. Try again in ${rateLimit.retryAfterSeconds}s.`);
  }

  reportProgress(1, "running");
  const parsed = discoverIncidentSchema.safeParse({
    title: formData.get("title"),
    category: formData.get("category"),
    locationText: formData.get("locationText"),
    description: formData.get("description"),
    referenceUrl: formData.get("referenceUrl") ?? "",
  });

  if (!parsed.success) {
    return failure(
      "Please fix the highlighted fields before submitting.",
      parsed.error.flatten().fieldErrors
    );
  }

  if (parsed.data.referenceUrl) {
    const dnsCheck = await resolveAndValidatePublicUrl(parsed.data.referenceUrl);
    if (!dnsCheck.valid) {
      const error = dnsCheck.error ?? "Reference URL failed DNS SSRF validation.";
      return failure(error, { referenceUrl: [error] });
    }
  }

  const storagePath = String(formData.get("storagePath") ?? "").trim() || null;
  const contentHash = String(formData.get("contentHash") ?? "").trim() || null;
  const uploadedMediaType = String(formData.get("mediaType") ?? "").trim();
  reportProgress(1, "completed");
  reportProgress(2, "running");

  const operator = await getAuthenticatedOperator();
  const startedAt = new Date().toISOString();
  const research = await new OlostepResearchAdapter().investigateIncident({
    title: parsed.data.title,
    description: parsed.data.description,
    locationText: parsed.data.locationText,
    submittedUrls: parsed.data.referenceUrl ? [parsed.data.referenceUrl] : [],
  });
  reportProgress(2, "completed");
  reportProgress(3, "running");

  const verification = await new GroqReasoningAdapter().verifyEvidence({
    title: parsed.data.title,
    description: parsed.data.description,
    citations: research.citations,
  });
  reportProgress(3, "completed");
  reportProgress(4, "running");
  const completedAt = new Date().toISOString();

  const { data: incidentRows, error: incidentError } = await supabaseRestInsert<{ id: string }>(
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
  if (incidentError || !incidentRows?.[0]?.id) {
    return failure(incidentError ?? "Failed to insert incident row into Supabase.");
  }

  const incidentId = incidentRows[0].id;
  const { error: locationError } = await supabaseRestInsert("incident_locations", {
    incident_id: incidentId,
    formatted_address: parsed.data.locationText,
  });
  if (locationError) {
    return failure(`Incident ${incidentId} was created, but its location could not be saved: ${locationError}`);
  }

  const idempotencyKey = createHash("sha256")
    .update(`${incidentId}:${parsed.data.title}:${startedAt}`)
    .digest("hex");
  const { data: jobRows, error: jobError } = await supabaseRestInsert<{ id: string }>(
    "research_jobs",
    {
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
    }
  );
  if (jobError) {
    return failure(`Incident ${incidentId} was created, but the research job could not be saved: ${jobError}`);
  }

  let primarySourceId: string | null = null;
  if (research.citations.length > 0) {
    const { data: insertedSources, error: sourcesError } = await supabaseRestInsert<{ id: string }>(
      "evidence_sources",
      research.citations.map((citation: ResearchCitation) => ({
        incident_id: incidentId,
        source_type: citation.sourceType,
        url: citation.url,
        domain: citation.domain,
        title: citation.title,
        raw_excerpt: citation.excerpt,
        reliability_score: 0.75,
      }))
    );
    if (sourcesError) {
      return failure(`Incident ${incidentId} was created, but its sources could not be saved: ${sourcesError}`);
    }
    primarySourceId = insertedSources?.[0]?.id ?? null;
  }

  const resolvedMediaType =
    storagePath && (uploadedMediaType === "image" || uploadedMediaType === "document")
      ? uploadedMediaType
      : parsed.data.referenceUrl
        ? "web_snapshot"
        : "text_claim";

  const { error: evidenceError } = await supabaseRestInsert("evidence_items", {
    incident_id: incidentId,
    source_id: primarySourceId,
    submitted_by: operator?.userId ?? null,
    evidence_stage: "initial_report",
    media_type: resolvedMediaType,
    storage_path: storagePath,
    content_hash: contentHash,
    extracted_claims: verification.extractedClaims,
    verification_status:
      research.citations.length > 0 || storagePath ? "corroborated" : "pending",
    captured_at: storagePath ? startedAt : null,
  });
  if (evidenceError) {
    return failure(`Incident ${incidentId} was created, but its evidence could not be saved: ${evidenceError}`);
  }

  if (parsed.data.referenceUrl) {
    const { error: monitorError } = await supabaseRestInsert("monitoring_rules", {
      incident_id: incidentId,
      target_url: parsed.data.referenceUrl,
      check_interval_minutes: 1440,
      is_active: true,
    });
    if (monitorError) {
      return failure(`Incident ${incidentId} was created, but monitoring could not be scheduled: ${monitorError}`);
    }
  }

  const { data: runRows, error: runError } = await supabaseRestInsert<{ id: string }>(
    "agent_runs",
    {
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
    }
  );
  if (runError) {
    return failure(`Incident ${incidentId} was created, but its reasoning run could not be saved: ${runError}`);
  }

  const { error: actionError } = await supabaseRestInsert("proposed_actions", {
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
  if (actionError) {
    return failure(`Incident ${incidentId} was created, but its proposed action could not be saved: ${actionError}`);
  }

  const { error: auditError } = await supabaseRestInsert("audit_logs", {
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
  if (auditError) {
    return failure(`Incident ${incidentId} was created, but its audit event could not be saved: ${auditError}`);
  }

  revalidatePath("/discover");
  revalidatePath("/incidents");
  revalidatePath("/dashboard");
  revalidatePath("/trace");
  revalidatePath("/board");
  reportProgress(4, "completed");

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
