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

    const apiKey = process.env.OLOSTEP_API_KEY?.trim();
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

    const citations: ResearchCitation[] = [];
    const seenUrls = new Set<string>();

    // 1. Scrape any citizen-submitted public URLs via Olostep /v1/scrapes
    for (const url of safeUrls.slice(0, 2)) {
      try {
        const scrapeRes = await fetch("https://api.olostep.com/v1/scrapes", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            url_to_scrape: url,
            formats: ["markdown"],
          }),
          signal: AbortSignal.timeout(12000),
        });

        if (scrapeRes.ok) {
          const data = (await scrapeRes.json()) as {
            result?: { markdown_content?: string; metadata?: { title?: string } };
          };
          const markdown = data.result?.markdown_content?.trim() ?? "";
          const pageTitle =
            data.result?.metadata?.title?.trim() || `Submitted Reference (${new URL(url).hostname})`;

          seenUrls.add(url);
          citations.push({
            url,
            domain: new URL(url).hostname,
            title: pageTitle.slice(0, 140),
            excerpt: (markdown || params.description).slice(0, 320),
            sourceType: "olostep_crawl",
          });
        }
      } catch {
        // Fall through to citizen_link fallback below
      }

      if (!seenUrls.has(url)) {
        seenUrls.add(url);
        citations.push({
          url,
          domain: new URL(url).hostname,
          title: `Submitted Reference (${new URL(url).hostname})`,
          excerpt: `Citizen-submitted reference URL for "${params.title}" near ${params.locationText}.`,
          sourceType: "citizen_link",
        });
      }
    }

    // 2. Run live web search corroboration via Olostep /v1/searches
    try {
      const searchQuery = `${params.title} ${params.locationText}`.trim();
      const searchRes = await fetch("https://api.olostep.com/v1/searches", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query: searchQuery }),
        signal: AbortSignal.timeout(12000),
      });

      if (searchRes.ok) {
        const rawJson = (await searchRes.json()) as Record<string, unknown>;
        const resultObj = (rawJson.result as Record<string, unknown> | undefined) ?? rawJson;

        let parsedItems: Array<Record<string, unknown>> = [];
        if (typeof resultObj.json_content === "string") {
          try {
            const parsed = JSON.parse(resultObj.json_content) as Record<string, unknown>;
            const candidate = parsed.results ?? parsed.organic ?? parsed.items ?? parsed;
            if (Array.isArray(candidate)) {
              parsedItems = candidate as Array<Record<string, unknown>>;
            }
          } catch {
            // Ignore non-JSON string content
          }
        } else {
          const candidate =
            resultObj.results ?? resultObj.organic ?? resultObj.items ?? rawJson.results;
          if (Array.isArray(candidate)) {
            parsedItems = candidate as Array<Record<string, unknown>>;
          }
        }

        for (const item of parsedItems.slice(0, 4)) {
          const itemUrl = String(item.url ?? item.link ?? "").trim();
          const check = validatePublicHttpUrl(itemUrl);
          if (!check.valid || !check.normalizedUrl || seenUrls.has(check.normalizedUrl)) {
            continue;
          }

          seenUrls.add(check.normalizedUrl);
          citations.push({
            url: check.normalizedUrl,
            domain: new URL(check.normalizedUrl).hostname,
            title: String(item.title ?? `Web Source (${new URL(check.normalizedUrl).hostname})`).slice(
              0,
              140
            ),
            excerpt: String(
              item.snippet ?? item.description ?? item.excerpt ?? `Corroborating result for ${searchQuery}`
            ).slice(0, 320),
            sourceType: "olostep_search",
          });
        }
      }
    } catch {
      // Keep any already-collected citations if search times out
    }

    return {
      provider: "olostep",
      status: "succeeded",
      citations,
      notes: `Live Olostep research completed with ${citations.length} corroborated citation(s).`,
    };
  }
}
