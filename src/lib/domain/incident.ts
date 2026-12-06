export const PROBLEM_CATEGORIES = [
  "damaged_roads_potholes",
  "water_shortage_leakage",
  "electricity_interruption",
  "garbage_accumulation",
  "broken_streetlights",
  "public_infrastructure_damage",
  "safety_maintenance",
] as const;

export type ProblemCategory = (typeof PROBLEM_CATEGORIES)[number];

export const INCIDENT_STATUSES = [
  "discovered",
  "investigating",
  "verified",
  "coordinating",
  "monitoring",
  "resolution_pending",
  "resolved",
  "rejected",
] as const;

export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export interface ResolutionCheckInput {
  currentStatus: IncidentStatus;
  hasVerifiedProofOfResolution: boolean;
  hasHumanApproval: boolean;
}

export function formatCategoryLabel(category: string): string {
  return category
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function buildPublicSlug(title: string, incidentId: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return `${base || "incident"}-${incidentId.slice(0, 8)}`;
}

export function canTransitionToResolved(input: ResolutionCheckInput): {
  allowed: boolean;
  reason?: string;
} {
  if (input.currentStatus === "rejected") {
    return { allowed: false, reason: "Rejected incidents cannot be marked resolved." };
  }
  if (!input.hasVerifiedProofOfResolution) {
    return {
      allowed: false,
      reason: "Proof of Resolution required: attach verified post-remediation evidence first.",
    };
  }
  if (!input.hasHumanApproval) {
    return {
      allowed: false,
      reason: "Human approval required before transitioning an incident to resolved.",
    };
  }
  return { allowed: true };
}