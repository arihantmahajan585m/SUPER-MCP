import { validatePublicHttpUrl } from "../validation/ssrf";

export interface ResearchCitation {
  url: string;
  domain: string;
  title: string;
  excerpt: string;
  sourceType: "olostep_search" | "olostep_crawl" | "citizen_link";
}

export interface ResearchResult {
  provider: "olostep" | "mock";
  status: "succeeded" | "unavailable";
  citations: ResearchCitation[];
  notes?: string;
}

export interface ResearchProvider {
  investigateIncident(params: {
    title: string;
    description: string;
    locationText: string;
    submittedUrls?: string[];
  }): Promise<ResearchResult>;
}

export class OlostepResearchAdapter implements ResearchProvider {
  async investigateIncident(params: {
    title: string;
    description: string;
    locationText: string;
    submittedUrls?: string[];
  }): Promise<ResearchResult> {
    const safeUrls: string[] = [];
    for (const raw of params.submittedUrls ?? []) {
      const check = validatePublicHttpUrl(raw);
      if (check.valid && check.normalizedUrl) {
        safeUrls.push(check.normalizedUrl);
      }
    }

    const apiKey = process.env.OLOSTEP_API_KEY;
    if (!apiKey) {
      return {
        provider: "mock",
        status: "succeeded",
        notes: "OLOSTEP_API_KEY unset — returned deterministic offline mock research.",
        citations: safeUrls.map((url) => ({
          url,
          domain: new URL(url).hostname,
          title: `Submitted Reference (${new URL(url).hostname})`,
          excerpt: `Offline mock excerpt for "${params.title}" near ${params.locationText}.`,
          sourceType: "citizen_link",
        })),
      };
    }

    // Live Olostep API integration placeholder — implement once OLOSTEP_API_KEY is provisioned
    return {
      provider: "olostep",
      status: "unavailable",
      citations: [],
      notes: "Live Olostep HTTP client not yet wired; configure endpoint contract before enabling.",
    };
  }
}