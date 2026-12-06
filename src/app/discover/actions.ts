"use server";

import { discoverIncidentSchema } from "@/lib/validation/incident-schema";
import { OlostepResearchAdapter } from "@/lib/adapters/research";
import { GeminiReasoningAdapter } from "@/lib/adapters/reasoning";
import { canTransitionToResolved } from "@/lib/domain/incident";

export interface DiscoverActionState {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
  result?: {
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
      error: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const research = await new OlostepResearchAdapter().investigateIncident({
    title: parsed.data.title,
    description: parsed.data.description,
    locationText: parsed.data.locationText,
    submittedUrls: parsed.data.referenceUrl ? [parsed.data.referenceUrl] : [],
  });

  const verification = await new GeminiReasoningAdapter().verifyEvidence({
    title: parsed.data.title,
    description: parsed.data.description,
    citations: research.citations,
  });

  return {
    ok: true,
    result: {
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
