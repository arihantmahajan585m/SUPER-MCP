"use server";

import { revalidatePath } from "next/cache";
import { canTransitionToResolved } from "@/lib/domain/incident";
import { supabaseRestInsert, supabaseRestSelect } from "@/lib/supabase/admin";

function getSupabaseBaseUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return raw.replace(/\/+$/, "");
  }
}

async function supabaseRestPatch(
  table: string,
  filterQuery: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; error?: string }> {
  const url = getSupabaseBaseUrl();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceKey) {
    return { ok: false, error: "Missing Supabase credentials" };
  }

  const headers: Record<string, string> = {
    apikey: serviceKey,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };

  if (!serviceKey.startsWith("sb_secret_")) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }

  const res = await fetch(`${url}/rest/v1/${table}?${filterQuery}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  if (!res.ok) {
    return { ok: false, error: `HTTP ${res.status}: ${await res.text()}` };
  }

  return { ok: true };
}

export async function approveProposedAction(formData: FormData): Promise<void> {
  const actionId = String(formData.get("actionId") ?? "").trim();
  const incidentId = String(formData.get("incidentId") ?? "").trim();
  if (!actionId || !incidentId) return;

  await supabaseRestPatch("proposed_actions", `id=eq.${actionId}`, {
    status: "approved",
  });

  await supabaseRestInsert("approvals", {
    proposed_action_id: actionId,
    incident_id: incidentId,
    decision: "approved",
    notes: "Approved via operator coordination queue",
  });

  await supabaseRestInsert("audit_logs", {
    actor_type: "human_operator",
    entity_table: "proposed_actions",
    entity_id: actionId,
    action: "proposed_action_approved",
    after_state: { status: "approved", incidentId },
  });

  revalidatePath("/incidents");
  revalidatePath("/dashboard");
}

export async function submitProofAndResolve(formData: FormData): Promise<void> {
  const incidentId = String(formData.get("incidentId") ?? "").trim();
  const proofNotes = String(formData.get("proofNotes") ?? "").trim();
  const currentStatus = String(formData.get("currentStatus") ?? "coordinating").trim();
  const hasApprovedAction = formData.get("hasApprovedAction") === "true";

  if (!incidentId || !proofNotes) return;

  const gate = canTransitionToResolved({
    currentStatus: currentStatus as "discovered" | "verifying" | "coordinating" | "resolved" | "closed",
    hasVerifiedProofOfResolution: true,
    hasHumanApproval: hasApprovedAction,
  });

  if (!gate.allowed) {
    return;
  }

  await supabaseRestInsert("evidence_items", {
    incident_id: incidentId,
    evidence_stage: "proof_of_resolution",
    media_type: "text_claim",
    extracted_claims: [proofNotes],
    verification_status: "corroborated",
  });

  await supabaseRestPatch("incidents", `id=eq.${incidentId}`, {
    status: "resolved",
  });

  await supabaseRestInsert("audit_logs", {
    actor_type: "human_operator",
    entity_table: "incidents",
    entity_id: incidentId,
    action: "incident_resolved_with_proof",
    after_state: { status: "resolved", proofNotes },
  });

  revalidatePath("/incidents");
  revalidatePath("/dashboard");
}

export async function getLiveIncidentsFeed() {
  const [incidentsRes, locationsRes, actionsRes, evidenceRes] = await Promise.all([
    supabaseRestSelect<{
      id: string;
      title: string;
      description: string;
      category: string;
      severity: string;
      status: string;
      created_at: string;
    }>("incidents", "select=*&order=created_at.desc&limit=50"),
    supabaseRestSelect<{
      incident_id: string;
      formatted_address: string;
    }>("incident_locations", "select=incident_id,formatted_address"),
    supabaseRestSelect<{
      id: string;
      incident_id: string;
      action_type: string;
      rationale: string;
      status: string;
    }>("proposed_actions", "select=id,incident_id,action_type,rationale,status"),
    supabaseRestSelect<{
      id: string;
      incident_id: string;
      evidence_stage: string;
      verification_status: string;
    }>("evidence_items", "select=id,incident_id,evidence_stage,verification_status"),
  ]);

  return {
    incidents: incidentsRes.data,
    locations: locationsRes.data,
    actions: actionsRes.data,
    evidence: evidenceRes.data,
    error: incidentsRes.error,
  };
}
