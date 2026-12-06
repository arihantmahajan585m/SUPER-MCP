"use server";

import { revalidatePath } from "next/cache";
import { GroqReasoningAdapter } from "@/lib/adapters/reasoning";
import { OlostepResearchAdapter } from "@/lib/adapters/research";
import {
  addInMemoryIncident,
  type IncidentCategory,
  type IncidentSeverity,
} from "@/lib/store/incidents";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export interface DiscoverSubmitState {
  status: "idle" | "success" | "error";
  message: string;
  incidentId?: string;
}

const VALID_CATEGORIES: IncidentCategory[] = [
  "damaged_roads_potholes",
  "water_shortage_leakage",
  "electricity_interruption",
  "garbage_accumulation",
  "broken_streetlights",
  "public_infrastructure_damage",
  "safety_maintenance",
];

const VALID_SEVERITIES: IncidentSeverity[] = ["low", "medium", "high", "critical"];

export async function submitDiscoverIncident(
  _prevState: DiscoverSubmitState,
  formData: FormData
): Promise<DiscoverSubmitState> {
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const formattedAddress = String(formData.get("formattedAddress") ?? "").trim();
  const landmark = String(formData.get("landmark") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const categoryRaw = String(formData.get("category") ?? "").trim();
  const severityRaw = String(formData.get("severity") ?? "medium").trim();
  const sourceUrl = String(formData.get("sourceUrl") ?? "").trim();

  if (title.length < 5) {
    return {
      status: "error",
      message: "Provide a clear incident title (at least 5 characters).",
    };
  }
  if (description.length < 15) {
    return {
      status: "error",
      message: "Provide a detailed description (at least 15 characters).",
    };
  }
  if (formattedAddress.length < 3) {
    return {
      status: "error",
      message: "Provide the exact street, area, or facility location.",
    };
  }

  const category: IncidentCategory = VALID_CATEGORIES.includes(
    categoryRaw as IncidentCategory
  )
    ? (categoryRaw as IncidentCategory)
    : "public_infrastructure_damage";

  const severity: IncidentSeverity = VALID_SEVERITIES.includes(
    severityRaw as IncidentSeverity
  )
    ? (severityRaw as IncidentSeverity)
    : "medium";

  const research = new OlostepResearchAdapter();
  const reasoning = new GroqReasoningAdapter();

  const citations = await research.gatherPublicContext({
    query: `${title} ${city || formattedAddress}`,
    sourceUrl: sourceUrl || undefined,
  });

  const assessment = await reasoning.verifyEvidence({
    title,
    description,
    citations,
  });

  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data: incidentRow, error: incidentErr } = await supabase
      .from("incidents")
      .insert({
        title,
        description,
        category,
        severity,
        status: "investigating",
      })
      .select("id")
      .single();

    if (!incidentErr && incidentRow?.id) {
      const incidentId = incidentRow.id as string;

      await supabase.from("incident_locations").insert({
        incident_id: incidentId,
        formatted_address: formattedAddress,
        landmark: landmark || null,
        city: city || null,
      });

      let sourceId: string | null = null;
      if (citations.length > 0) {
        const primary = citations[0];
        const { data: srcRow } = await supabase
          .from("evidence_sources")
          .insert({
            incident_id: incidentId,
            source_type: sourceUrl ? "citizen_link" : "olostep_search",
            url: primary.url ?? sourceUrl ?? null,
            title: primary.title ?? null,
            raw_excerpt: primary.snippet ?? null,
            reliability_score: 0.75,
          })
          .select("id")
          .single();
        sourceId = (srcRow?.id as string) ?? null;
      }

      await supabase.from("evidence_items").insert({
        incident_id: incidentId,
        source_id: sourceId,
        evidence_stage: "initial_report",
        media_type: sourceUrl ? "web_snapshot" : "text_claim",
        extracted_claims: assessment.extractedClaims,
        verification_status: citations.length > 0 ? "corroborated" : "pending",
      });

      const { data: runRow } = await supabase
        .from("agent_runs")
        .insert({
          incident_id: incidentId,
          provider: assessment.provider,
          model_name:
            assessment.provider === "groq"
              ? process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile"
              : "offline-mock-v1",
          run_purpose: "initial_verification",
          structured_output: assessment,
          confidence_score: assessment.confidenceScore,
        })
        .select("id")
        .single();

      await supabase.from("proposed_actions").insert({
        incident_id: incidentId,
        agent_run_id: (runRow?.id as string) ?? null,
        action_type: assessment.recommendedAction,
        rationale: assessment.summary,
        action_payload: {
          extractedClaims: assessment.extractedClaims,
          contradictions: assessment.contradictions,
          confidenceScore: assessment.confidenceScore,
        },
        status: "pending_approval",
      });

      await supabase.from("audit_logs").insert({
        actor_type: "ai_agent",
        entity_table: "incidents",
        entity_id: incidentId,
        action: "incident_discovered_and_assessed",
        after_state: {
          status: "investigating",
          provider: assessment.provider,
          recommendedAction: assessment.recommendedAction,
        },
      });

      revalidatePath("/discover");
      revalidatePath("/incidents");
      revalidatePath("/dashboard");

      return {
        status: "success",
        incidentId,
        message: `Saved to Supabase PostgreSQL (${incidentId.slice(0, 8)}…) — ${assessment.summary}`,
      };
    }
  }

  const created = addInMemoryIncident({
    title,
    description,
    category,
    severity,
    formattedAddress,
    landmark: landmark || undefined,
    city: city || undefined,
    sourceUrl: sourceUrl || undefined,
    assessmentSummary: assessment.summary,
    recommendedAction: assessment.recommendedAction,
  });

  revalidatePath("/discover");
  revalidatePath("/incidents");
  revalidatePath("/dashboard");

  return {
    status: "success",
    incidentId: created.id,
    message: `Incident ${created.id} logged in fallback memory (${assessment.summary})`,
  };
}
