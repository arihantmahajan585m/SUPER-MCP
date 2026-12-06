"use server";

import { revalidatePath } from "next/cache";
import { discoverIncidentSchema } from "@/lib/validation/incident-schema";
import { OlostepResearchAdapter } from "@/lib/adapters/research";
import { GroqReasoningAdapter } from "@/lib/adapters/reasoning";
import { canTransitionToResolved } from "@/lib/domain/incident";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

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
    citationsCount: number;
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

  let incidentId: string | undefined;
  let persistedToDb = false;

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data: incidentRow, error: incidentErr } = await supabase
      .from("incidents")
      .insert({
        title: parsed.data.title,
        description: parsed.data.description,
        category: parsed.data.category,
        severity: "medium",
        status: "coordinating",
      })
      .select("id")
      .single();

    if (!incidentErr && incidentRow?.id) {
      incidentId = incidentRow.id as string;
      persistedToDb = true;

      await supabase.from("incident_locations").insert({
        incident_id: incidentId,
        formatted_address: parsed.data.locationText,
      });

      let primarySourceId: string | null = null;
      if (research.citations.length > 0) {
        const { data: insertedSources } = await supabase
          .from("evidence_sources")
          .insert(
            research.citations.map((c) => ({
              incident_id: incidentId,
              source_type: c.sourceType,
              url: c.url,
              domain: c.domain,
              title: c.title,
              raw_excerpt: c.excerpt,
              reliability_score: 0.75,
            }))
          )
          .select("id");

        if (insertedSources && insertedSources.length > 0) {
          primarySourceId = insertedSources[0].id as string;
        }
      }

      await supabase.from("evidence_items").insert({
        incident_id: incidentId,
        source_id: primarySourceId,
        evidence_stage: "initial_report",
        media_type: parsed.data.referenceUrl ? "web_snapshot" : "text_claim",
        extracted_claims: verification.extractedClaims,
        verification_status: research.citations.length > 0 ? "corroborated" : "pending",
      });

      const { data: runRow } = await supabase
        .from("agent_runs")
        .insert({
          incident_id: incidentId,
          provider: verification.provider,
          model_name:
            verification.provider === "groq"
              ? process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile"
              : "offline-mock-v1",
          run_purpose: "initial_verification",
          structured_output: verification,
          confidence_score: verification.confidenceScore,
        })
        .select("id")
        .single();

      await supabase.from("proposed_actions").insert({
        incident_id: incidentId,
        agent_run_id: (runRow?.id as string) ?? null,
        action_type: verification.recommendedAction,
        rationale: verification.summary,
        action_payload: {
          extractedClaims: verification.extractedClaims,
          contradictions: verification.contradictions,
          confidenceScore: verification.confidenceScore,
        },
        status: "pending_approval",
      });

      await supabase.from("audit_logs").insert({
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
    }
  }

  revalidatePath("/discover");

  return {
    ok: true,
    result: {
      incidentId,
      persistedToDb,
      status: "coordinating",
      researchProvider: research.provider,
      reasoningProvider: verification.provider,
      citationsCount: research.citations.length,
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
