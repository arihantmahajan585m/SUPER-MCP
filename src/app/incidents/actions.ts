"use server";

import { revalidatePath } from "next/cache";
import {
  buildPublicSlug,
  canTransitionToResolved,
  INCIDENT_STATUSES,
  type IncidentStatus,
} from "@/lib/domain/incident";
import { resolveAndValidatePublicUrl } from "@/lib/security/dns-ssrf";
import {
  ALLOWED_EVIDENCE_MIMES,
  computeSha256Hex,
  EVIDENCE_BUCKET,
  MAX_EVIDENCE_BYTES,
  mediaTypeForMime,
  verifyFileMagicBytes,
} from "@/lib/storage/evidence-storage";
import {
  getSupabaseAdminClient,
  supabaseRestInsert,
  supabaseRestPatch,
  supabaseRestSelect,
} from "@/lib/supabase/admin";
import { getAuthenticatedOperator } from "@/lib/supabase/auth";

export interface GateMutationState {
  ok: boolean;
  error?: string;
  message?: string;
}

function revalidateWorkspace(incidentId?: string, publicSlug?: string) {
  revalidatePath("/incidents");
  revalidatePath("/dashboard");
  revalidatePath("/trace");
  revalidatePath("/board");
  revalidatePath("/reports");
  revalidatePath("/status");
  if (incidentId) revalidatePath(`/incidents/${incidentId}`);
  if (publicSlug) revalidatePath(`/reports/${publicSlug}`);
}

export async function approveProposedAction(
  _prev: GateMutationState,
  formData: FormData
): Promise<GateMutationState> {
  const operator = await getAuthenticatedOperator();
  if (!operator || !operator.isModerator) {
    return {
      ok: false,
      error: "Moderator authentication required before approving Governance Gate actions.",
    };
  }

  const actionId = String(formData.get("actionId") ?? "").trim();
  const incidentId = String(formData.get("incidentId") ?? "").trim();
  if (!actionId || !incidentId) {
    return { ok: false, error: "Missing action or incident identifier." };
  }

  const patchRes = await supabaseRestPatch("proposed_actions", `id=eq.${actionId}`, {
    status: "approved",
  });
  if (!patchRes.ok) {
    return { ok: false, error: patchRes.error ?? "Failed to update proposed action." };
  }

  const { error: approvalErr } = await supabaseRestInsert("approvals", {
    proposed_action_id: actionId,
    approver_id: operator.userId,
    decision: "approved",
    review_notes: `Approved by ${operator.fullName} (${operator.email}) via Governance Gate`,
  });

  if (approvalErr) {
    return { ok: false, error: `Approval record failed: ${approvalErr}` };
  }

  await supabaseRestInsert("audit_logs", {
    actor_profile_id: operator.userId,
    actor_type: "user",
    entity_table: "proposed_actions",
    entity_id: actionId,
    action: "proposed_action_approved",
    after_state: { status: "approved", incidentId, approverEmail: operator.email },
  });

  revalidateWorkspace(incidentId);
  return { ok: true, message: "Human Governance Gate approved." };
}

export async function rejectProposedAction(
  _prev: GateMutationState,
  formData: FormData
): Promise<GateMutationState> {
  const operator = await getAuthenticatedOperator();
  if (!operator || !operator.isModerator) {
    return {
      ok: false,
      error: "Moderator authentication required before rejecting Governance Gate actions.",
    };
  }

  const actionId = String(formData.get("actionId") ?? "").trim();
  const incidentId = String(formData.get("incidentId") ?? "").trim();
  const reason =
    String(formData.get("reason") ?? "").trim() || "Rejected at human governance checkpoint";
  if (!actionId || !incidentId) {
    return { ok: false, error: "Missing action or incident identifier." };
  }

  const patchRes = await supabaseRestPatch("proposed_actions", `id=eq.${actionId}`, {
    status: "rejected",
  });
  if (!patchRes.ok) {
    return { ok: false, error: patchRes.error ?? "Failed to reject proposed action." };
  }

  const { error: approvalErr } = await supabaseRestInsert("approvals", {
    proposed_action_id: actionId,
    approver_id: operator.userId,
    decision: "rejected",
    review_notes: `${reason} (${operator.email})`,
  });

  if (approvalErr) {
    return { ok: false, error: `Rejection record failed: ${approvalErr}` };
  }

  await supabaseRestInsert("audit_logs", {
    actor_profile_id: operator.userId,
    actor_type: "user",
    entity_table: "proposed_actions",
    entity_id: actionId,
    action: "proposed_action_rejected",
    after_state: { status: "rejected", incidentId, reason, approverEmail: operator.email },
  });

  revalidateWorkspace(incidentId);
  return { ok: true, message: "Action rejected and logged." };
}

export async function submitProofAndResolve(
  _prev: GateMutationState,
  formData: FormData
): Promise<GateMutationState> {
  const operator = await getAuthenticatedOperator();
  if (!operator || !operator.isModerator) {
    return {
      ok: false,
      error: "Moderator authentication required to verify Proof of Resolution.",
    };
  }

  const incidentId = String(formData.get("incidentId") ?? "").trim();
  const proofNotes = String(formData.get("proofNotes") ?? "").trim();
  const rawProofUrl = String(formData.get("proofUrl") ?? "").trim();
  const storagePath = String(formData.get("storagePath") ?? "").trim() || null;
  const contentHash = String(formData.get("contentHash") ?? "").trim() || null;

  if (!incidentId || !proofNotes) {
    return { ok: false, error: "Post-remediation inspection notes are required." };
  }
  if (proofNotes.length > 2000) {
    return {
      ok: false,
      error: "Post-remediation inspection notes must be 2000 characters or fewer.",
    };
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return { ok: false, error: "Supabase is unavailable; Proof of Resolution was not recorded." };
  }

  const { data: incident, error: incidentError } = await admin
    .from("incidents")
    .select("title, status")
    .eq("id", incidentId)
    .maybeSingle();
  if (incidentError) {
    return { ok: false, error: `Could not verify incident state: ${incidentError.message}` };
  }
  if (!incident) {
    return { ok: false, error: "Incident not found." };
  }
  if (!INCIDENT_STATUSES.includes(incident.status as IncidentStatus)) {
    return { ok: false, error: "Incident has an invalid status and cannot be resolved." };
  }

  const { data: approvedActions, error: actionError } = await admin
    .from("proposed_actions")
    .select("id")
    .eq("incident_id", incidentId)
    .eq("status", "approved")
    .limit(1);
  if (actionError) {
    return { ok: false, error: `Could not verify moderator approval: ${actionError.message}` };
  }
  const approvedActionId = approvedActions?.[0]?.id;
  if (!approvedActionId) {
    return { ok: false, error: "An approved Governance Gate action is required before resolution." };
  }

  const { data: approval, error: approvalError } = await admin
    .from("approvals")
    .select("id")
    .eq("proposed_action_id", approvedActionId)
    .eq("decision", "approved")
    .maybeSingle();
  if (approvalError) {
    return { ok: false, error: `Could not verify approval record: ${approvalError.message}` };
  }
  if (!approval) {
    return { ok: false, error: "The approved action has no matching human approval record." };
  }

  if (
    !storagePath ||
    !contentHash ||
    storagePath.includes("..") ||
    !/^proof_of_resolution\/[a-zA-Z0-9._-]+$/.test(storagePath)
  ) {
    return { ok: false, error: "Upload a post-remediation photo or PDF before resolving this incident." };
  }

  const { data: proofFile, error: proofFileError } = await admin.storage
    .from(EVIDENCE_BUCKET)
    .download(storagePath);
  if (proofFileError || !proofFile) {
    return { ok: false, error: "Uploaded Proof of Resolution file is unavailable." };
  }

  const proofBytes = new Uint8Array(await proofFile.arrayBuffer());
  if (
    proofBytes.length === 0 ||
    proofBytes.length > MAX_EVIDENCE_BYTES ||
    !ALLOWED_EVIDENCE_MIMES.has(proofFile.type) ||
    !verifyFileMagicBytes(proofBytes, proofFile.type) ||
    computeSha256Hex(proofBytes) !== contentHash
  ) {
    return {
      ok: false,
      error: "Uploaded proof file failed signature, size, or SHA-256 verification.",
    };
  }

  const gate = canTransitionToResolved({
    currentStatus: incident.status as IncidentStatus,
    hasVerifiedProofOfResolution: true,
    hasHumanApproval: true,
  });
  if (!gate.allowed) {
    return { ok: false, error: gate.reason ?? "Resolution gate locked." };
  }

  let validatedUrl: string | null = null;
  if (rawProofUrl) {
    const ssrfCheck = await resolveAndValidatePublicUrl(rawProofUrl);
    if (!ssrfCheck.valid || !ssrfCheck.normalizedUrl) {
      return { ok: false, error: ssrfCheck.error ?? "Proof URL blocked by SSRF guard." };
    }
    validatedUrl = ssrfCheck.normalizedUrl;
  }

  const { data: dup, error: duplicateError } = await admin
    .from("evidence_items")
    .select("id")
    .eq("evidence_stage", "proof_of_resolution")
    .eq("content_hash", contentHash)
    .limit(1);
  if (duplicateError) {
    return { ok: false, error: `Could not check for duplicate proof: ${duplicateError.message}` };
  }
  if (dup && dup.length > 0) {
    return {
      ok: false,
      error: "Duplicate proof image rejected: SHA-256 hash already exists on another resolution.",
    };
  }

  let proofSourceId: string | null = null;
  if (validatedUrl) {
    const { data: insertedSource, error: sourceError } = await supabaseRestInsert<{ id: string }>(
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
    if (sourceError) {
      return { ok: false, error: `Failed to record proof reference: ${sourceError}` };
    }
    proofSourceId = insertedSource?.[0]?.id ?? null;
  }

  const resolvedMediaType = mediaTypeForMime(proofFile.type);

  const resolvedAt = new Date().toISOString();

  const { error: evErr } = await supabaseRestInsert("evidence_items", {
    incident_id: incidentId,
    source_id: proofSourceId,
    submitted_by: operator.userId,
    evidence_stage: "proof_of_resolution",
    media_type: resolvedMediaType,
    storage_path: storagePath,
    content_hash: contentHash,
    extracted_claims: validatedUrl ? [proofNotes, `Verified URL: ${validatedUrl}`] : [proofNotes],
    verification_status: "corroborated",
    captured_at: resolvedAt,
  });

  if (evErr) {
    return { ok: false, error: `Failed to record Proof of Resolution: ${evErr}` };
  }

  const patchRes = await supabaseRestPatch("incidents", `id=eq.${incidentId}`, {
    status: "resolved",
    resolution_verified_at: resolvedAt,
  });

  if (!patchRes.ok) {
    return { ok: false, error: patchRes.error ?? "Failed to update incident status." };
  }

  const publicSlug = buildPublicSlug(incident.title, incidentId);
  const summaryMarkdown = [
    `# Verified Civic Resolution: ${incident.title}`,
    "",
    `- **Incident ID:** \`${incidentId}\``,
    `- **Verified At:** ${resolvedAt}`,
    `- **Approved By:** ${operator.fullName} (${operator.email})`,
    `- **Post-Remediation Evidence:** ${proofNotes}`,
    validatedUrl ? `- **Corroborating URL:** ${validatedUrl}` : null,
    contentHash ? `- **Proof SHA-256 Digest:** \`${contentHash}\`` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const { error: reportError } = await admin.from("public_reports").upsert(
    {
      incident_id: incidentId,
      public_slug: publicSlug,
      external_page_url: `/reports/${publicSlug}`,
      summary_markdown: summaryMarkdown,
      is_published: true,
      published_at: resolvedAt,
    },
    { onConflict: "incident_id" }
  );
  if (reportError) {
    return { ok: false, error: `Incident resolved, but certificate publication failed: ${reportError.message}` };
  }

  const { error: auditError } = await supabaseRestInsert("audit_logs", {
    actor_profile_id: operator.userId,
    actor_type: "user",
    entity_table: "incidents",
    entity_id: incidentId,
    action: "incident_resolved_with_proof",
    after_state: {
      status: "resolved",
      proofNotes,
      proofUrl: validatedUrl,
      storagePath,
      contentHash,
      publicSlug,
    },
  });
  if (auditError) {
    return { ok: false, error: `Incident resolved, but audit logging failed: ${auditError}` };
  }

  revalidateWorkspace(incidentId, publicSlug);
  return { ok: true, message: `Incident resolved & certificate published at /reports/${publicSlug}.` };
}

export interface IncidentRow {
  id: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  status: string;
  resolution_verified_at?: string | null;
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
  storage_path?: string | null;
  content_hash?: string | null;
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

export interface PublicReportRow {
  incident_id: string;
  public_slug: string;
  is_published: boolean;
}

export async function getLiveIncidentsFeed() {
  const [incidentsRes, locationsRes, actionsRes, evidenceRes, sourcesRes, runsRes, reportsRes] =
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
        "select=id,incident_id,evidence_stage,media_type,storage_path,content_hash,extracted_claims,verification_status,created_at"
      ),
      supabaseRestSelect<EvidenceSourceRow>(
        "evidence_sources",
        "select=id,incident_id,source_type,url,domain,title,raw_excerpt"
      ),
      supabaseRestSelect<AgentRunRow>(
        "agent_runs",
        "select=id,incident_id,provider,model_name,confidence_score,created_at&order=created_at.desc"
      ),
      supabaseRestSelect<PublicReportRow>(
        "public_reports",
        "select=incident_id,public_slug,is_published"
      ),
    ]);

  return {
    incidents: incidentsRes.data,
    locations: locationsRes.data,
    actions: actionsRes.data,
    evidence: evidenceRes.data,
    sources: sourcesRes.data,
    runs: runsRes.data,
    reports: reportsRes.data,
    error: incidentsRes.error,
  };
}
