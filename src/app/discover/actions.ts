"use server";

import { revalidatePath } from "next/cache";
import { discoverIncidentSchema } from "@/lib/validation/incident-schema";
import { OlostepResearchAdapter, type ResearchCitation } from "@/lib/adapters/research";
import { GroqReasoningAdapter } from "@/lib/adapters/reasoning";
import { canTransitionToResolved } from "@/lib/domain/incident";
import { supabaseRestInsert } from "@/lib/supabase/admin";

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
    resolutionGatePreview: { allowed: boolean; reason?: string };
  };
}

export async function submitDiscoverIncident(
  _prevState: DiscoverActionState,
  formData: FormData
): Promise<DiscoverActionState> {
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

  const { data: incidentRows, error: incidentErr } = await supabaseRestInsert<{ id: string }>(
    "incidents",
    {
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

  await supabaseRestInsert("evidence_items", {
    incident_id: incidentId,
    source_id: primarySourceId,
    evidence_stage: "initial_report",
    media_type: parsed.data.referenceUrl ? "web_snapshot" : "text_claim",
    extracted_claims: verification.extractedClaims,
    verification_status: research.citations.length > 0 ? "corroborated" : "pending",
  });

  const { data: runRows } = await supabaseRestInsert<{ id: string }>("agent_runs", {
    incident_id: incidentId,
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
    actor_type: "ai_agent",
    entity_table: "incidents",
    entity_id: incidentId,
    action: "incident_discovered_and_assessed",
    after_state: {
      status: "coordinating",
      researchProvider: research.provider,
      reasoningProvider: verification.provider,
      recommendedAction: verification.recommendedAction,
    },
  });

  revalidatePath("/discover");
  revalidatePath("/incidents");
  revalidatePath("/dashboard");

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
      resolutionGatePreview: canTransitionToResolved({
        currentStatus: "coordinating",
        hasVerifiedProofOfResolution: false,
        hasHumanApproval: false,
      }),
    },
  };
}
