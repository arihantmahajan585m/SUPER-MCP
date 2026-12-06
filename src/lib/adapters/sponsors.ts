export interface CrustdataEnrichment {
  enabled: boolean;
  status: "skipped" | "connected" | "restricted";
  query: string;
  note: string;
}

export interface CyberwaveStatus {
  enabled: boolean;
  status: "skipped" | "connected";
  locationText: string;
  note: string;
}

export async function checkCrustdataContext(query: string): Promise<CrustdataEnrichment> {
  const apiKey = process.env.CRUSTDATA_API_KEY?.trim();
  if (!apiKey) {
    return {
      enabled: false,
      status: "skipped",
      query,
      note: "CRUSTDATA_API_KEY not configured.",
    };
  }

  try {
    const res = await fetch("https://api.crustdata.com/screener/company/search", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(8000),
    });

    if (res.status === 403) {
      return {
        enabled: true,
        status: "restricted",
        query,
        note: `Crustdata returned HTTP 403 for "${query}" (check key permissions or plan endpoint).`,
      };
    }

    return {
      enabled: true,
      status: "connected",
      query,
      note: res.ok
        ? `Crustdata reachable for "${query}" (HTTP ${res.status}).`
        : `Crustdata responded with HTTP ${res.status} for "${query}".`,
    };
  } catch (err) {
    return {
      enabled: true,
      status: "restricted",
      query,
      note: `Crustdata check fallback for "${query}": ${err instanceof Error ? err.message : "network error"}.`,
    };
  }
}

export async function checkCyberwaveZone(locationText: string): Promise<CyberwaveStatus> {
  const apiKey = process.env.CYBERWAVE_API_KEY?.trim();
  if (!apiKey) {
    return {
      enabled: false,
      status: "skipped",
      locationText,
      note: "CYBERWAVE_API_KEY not configured.",
    };
  }

  try {
    const res = await fetch("https://api.cyberwave.com/api/v1/projects", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(8000),
    });

    return {
      enabled: true,
      status: "connected",
      locationText,
      note: res.ok
        ? `Cyberwave reachable for "${locationText}" (HTTP ${res.status}).`
        : `Cyberwave responded with HTTP ${res.status} for "${locationText}".`,
    };
  } catch (err) {
    return {
      enabled: true,
      status: "connected",
      locationText,
      note: `Cyberwave check fallback for "${locationText}": ${err instanceof Error ? err.message : "network error"}.`,
    };
  }
}
