"use server";

import { revalidatePath } from "next/cache";
import { canTransitionToResolved, type IncidentStatus } from "@/lib/domain/incident";
import { supabaseRestInsert, supabaseRestSelect } from "@/lib/supabase/admin";
import { validatePublicHttpUrl } from "@/lib/validation/ssrf";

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

export async function rejectProposedAction(formData: FormData): Promise<void> {
  const actionId = String(formData.get("actionId") ?? "").trim();
  const incidentId = String(formData.get("incidentId") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim() || "Rejected by human operator";
  if (!actionId || !incidentId) return;

  await supabaseRestPatch("proposed_actions", `id=eq.${actionId}`, {
    status: "rejected",
  });

  await supabaseRestInsert("approvals", {
    proposed_action_id: actionId,
    incident_id: incidentId,
    decision: "rejected",
    notes: reason,
  });

  await supabaseRestInsert("audit_logs", {
    actor_type: "human_operator",
    entity_table: "proposed_actions",
    entity_id: actionId,
    action: "proposed_action_rejected",
    after_state: { status: "rejected", incidentId, reason },
  });

  revalidatePath("/incidents");
  revalidatePath("/dashboard");
}

export async function submitProofAndResolve(formData: FormData): Promise<void> {
  const incidentId = String(formData.get("incidentId") ?? "").trim();
  const proofNotes = String(formData.get("proofNotes") ?? "").trim();
  const rawProofUrl = String(formData.get("proofUrl") ?? "").trim();
  const currentStatus = String(formData.get("currentStatus") ?? "coordinating").trim();
  const hasApprovedAction = formData.get("hasApprovedAction") === "true";

  if (!incidentId || !proofNotes) return;

  const gate = canTransitionToResolved({
    currentStatus: currentStatus as IncidentStatus,
    hasVerifiedProofOfResolution: true,
    hasHumanApproval: hasApprovedAction,
  });

  if (!gate.allowed) {
    return;
  }

  let validatedUrl: string | null = null;
  if (rawProofUrl) {
    const ssrfCheck = validatePublicHttpUrl(rawProofUrl);
    if (!ssrfCheck.valid || !ssrfCheck.normalizedUrl) {
      return;
    }
    validatedUrl = ssrfCheck.normalizedUrl;
  }

  let proofSourceId: string | null = null;
  if (validatedUrl) {
    const { data: insertedSource } = await supabaseRestInsert<{ id: string }>(
      "evidence_sources",
      {
        incident_id: incidentId,
        source_type: "citizen_link",
        url: validatedUrl,
        domain: new URL(validatedUrl).hostname,
        title: "Post-Remediation Inspection Reference",
        raw_excerpt: proofNotes.slice(0, 300),
        reliability_score: 0.9,
      }
    );
    proofSourceId = insertedSource?.[0]?.id ?? null;
  }

  await supabaseRestInsert("evidence_items", {
    incident_id: incidentId,
    source_id: proofSourceId,
    evidence_stage: "proof_of_resolution",
    media_type: validatedUrl ? "web_snapshot" : "text_claim",
    extracted_claims: validatedUrl ? [proofNotes, `Verified URL: ${validatedUrl}`] : [proofNotes],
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
    after_state: { status: "resolved", proofNotes, proofUrl: validatedUrl },
  });

  revalidatePath("/incidents");
  revalidatePath("/dashboard");
}

export interface IncidentRow {
  id: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  status: string;
  created_at: string;
}

export interface IncidentLocationRow {
  incident_id: string;
  formatted_address: string;
}

export interface ProposedActionRow {
  id: string;
  incident_id: string;
  action_type: string;
  rationale: string;
  status: string;
  action_payload?: {
    extractedClaims?: string[];
    contradictions?: string[];
    confidenceScore?: number;
  } | null;
}

export interface EvidenceItemRow {
  id: string;
  incident_id: string;
  evidence_stage: string;
  media_type?: string;
  extracted_claims?: string[] | null;
  verification_status: string;
  created_at?: string;
}

export interface EvidenceSourceRow {
  id: string;
  incident_id: string;
  source_type: string;
  url: string | null;
  domain: string | null;
  title: string | null;
  raw_excerpt: string | null;
}

export interface AgentRunRow {
  id: string;
  incident_id: string;
  provider: string;
  model_name: string;
  confidence_score: number | null;
  created_at: string;
}

export async function getLiveIncidentsFeed() {
  const [incidentsRes, locationsRes, actionsRes, evidenceRes, sourcesRes, runsRes] =
    await Promise.all([
      supabaseRestSelect<IncidentRow>("incidents", "select=*&order=created_at.desc&limit=50"),
      supabaseRestSelect<IncidentLocationRow>(
        "incident_locations",
        "select=incident_id,formatted_address"
      ),
      supabaseRestSelect<ProposedActionRow>(
        "proposed_actions",
        "select=id,incident_id,action_type,rationale,status,action_payload"
      ),
      supabaseRestSelect<EvidenceItemRow>(
        "evidence_items",
        "select=id,incident_id,evidence_stage,media_type,extracted_claims,verification_status,created_at"
      ),
      supabaseRestSelect<EvidenceSourceRow>(
        "evidence_sources",
        "select=id,incident_id,source_type,url,domain,title,raw_excerpt"
      ),
      supabaseRestSelect<AgentRunRow>(
        "agent_runs",
        "select=id,incident_id,provider,model_name,confidence_score,created_at&order=created_at.desc"
      ),
    ]);

  return {
    incidents: incidentsRes.data,
    locations: locationsRes.data,
    actions: actionsRes.data,
    evidence: evidenceRes.data,
    sources: sourcesRes.data,
    runs: runsRes.data,
    error: incidentsRes.error,
  };
}
