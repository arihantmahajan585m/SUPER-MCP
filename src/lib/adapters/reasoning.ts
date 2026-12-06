import type { ResearchCitation } from "./research";

export interface VerificationAssessment {
  provider: "groq" | "mock";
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

export class GroqReasoningAdapter implements ReasoningProvider {
  private offlineMock(params: {
    title: string;
    description: string;
    citations: ResearchCitation[];
  }, note?: string): VerificationAssessment {
    const hasSources = params.citations.length > 0;
    return {
      provider: "mock",
      extractedClaims: [params.title, params.description.slice(0, 140)],
      contradictions: [],
      recommendedAction: hasSources ? "assign_organization" : "request_more_evidence",
      confidenceScore: hasSources ? 0.72 : 0.4,
      summary:
        note ??
        (hasSources
          ? "Offline mock assessment: external source attached; ready for human coordinator review."
          : "Offline mock assessment: no external public sources corroborated yet; request additional evidence."),
    };
  }

  async verifyEvidence(params: {
    title: string;
    description: string;
    citations: ResearchCitation[];
  }): Promise<VerificationAssessment> {
    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey) {
      return this.offlineMock(params);
    }

    const model = process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile";

    try {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                'You are a civic incident verification engine. Return ONLY valid JSON with keys: "extractedClaims" (string[]), "contradictions" (string[]), "recommendedAction" ("assign_organization" | "request_more_evidence" | "schedule_monitoring"), "confidenceScore" (number 0..1), and "summary" (string). Never mark an incident resolved.',
            },
            {
              role: "user",
              content: JSON.stringify({
                title: params.title,
                description: params.description,
                citations: params.citations,
              }),
            },
          ],
        }),
      });

      if (!response.ok) {
        return this.offlineMock(
          params,
          `Groq returned HTTP ${response.status}; fell back to offline mock verification.`
        );
      }

      const data = await response.json();
      const rawContent = data?.choices?.[0]?.message?.content;
      const parsed = JSON.parse(rawContent);

      const validActions = [
        "assign_organization",
        "request_more_evidence",
        "schedule_monitoring",
      ] as const;
      const recommendedAction = validActions.includes(parsed.recommendedAction)
        ? parsed.recommendedAction
        : "request_more_evidence";

      return {
        provider: "groq",
        extractedClaims: Array.isArray(parsed.extractedClaims)
          ? parsed.extractedClaims.map(String)
          : [params.title],
        contradictions: Array.isArray(parsed.contradictions)
          ? parsed.contradictions.map(String)
          : [],
        recommendedAction,
        confidenceScore:
          typeof parsed.confidenceScore === "number"
            ? Math.min(1, Math.max(0, parsed.confidenceScore))
            : 0.5,
        summary:
          typeof parsed.summary === "string" && parsed.summary.trim()
            ? parsed.summary.trim()
            : "Groq verification completed.",
      };
    } catch {
      return this.offlineMock(
        params,
        "Groq network or JSON parse fallback; used offline mock verification."
      );
    }
  }
}
