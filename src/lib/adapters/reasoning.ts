import type { ResearchCitation } from "./research";

export interface VerificationAssessment {
  provider: "gemini" | "mock";
  extractedClaims: string[];
  contradictions: string[];
  recommendedAction:
    | "assign_organization"
    | "request_more_evidence"
    | "schedule_monitoring";
  confidenceScore: number;
  summary: string;
}

export interface ReasoningProvider {
  verifyEvidence(params: {
    title: string;
    description: string;
    citations: ResearchCitation[];
  }): Promise<VerificationAssessment>;
}

export class GeminiReasoningAdapter implements ReasoningProvider {
  async verifyEvidence(params: {
    title: string;
    description: string;
    citations: ResearchCitation[];
  }): Promise<VerificationAssessment> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      const hasSources = params.citations.length > 0;
      return {
        provider: "mock",
        extractedClaims: [params.title, params.description.slice(0, 140)],
        contradictions: [],
        recommendedAction: hasSources ? "assign_organization" : "request_more_evidence",
        confidenceScore: hasSources ? 0.72 : 0.4,
        summary: hasSources
          ? "Offline mock assessment: external source attached; ready for human coordinator review."
          : "Offline mock assessment: no external public sources corroborated yet; request additional evidence.",
      };
    }

    // Live Gemini API integration placeholder — implement once GEMINI_API_KEY is provisioned
    return {
      provider: "gemini",
      extractedClaims: [],
      contradictions: [],
      recommendedAction: "request_more_evidence",
      confidenceScore: 0,
      summary: "Live Gemini structured verification client not yet wired.",
    };
  }
}