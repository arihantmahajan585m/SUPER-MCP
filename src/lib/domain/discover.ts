import type { ResearchCitation } from "@/lib/adapters/research";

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
    evidenceAttached: boolean;
    resolutionGatePreview: { allowed: boolean; reason?: string };
  };
}

export type DiscoverStreamMessage =
  | { type: "progress"; step: number; status: "running" | "completed" | "failed" }
  | { type: "complete"; state: DiscoverActionState }
  | { type: "error"; error: string; step?: number };
