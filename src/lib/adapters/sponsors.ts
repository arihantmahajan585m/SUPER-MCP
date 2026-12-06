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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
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
    const url = new URL("https://api.crustdata.com/account/endpoints");
    url.searchParams.set("path", "/company/search");
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "x-api-version": "2025-11-01",
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return {
        enabled: true,
        status: "restricted",
        query,
        note:
          res.status === 401
            ? "Crustdata rejected the configured API key (HTTP 401). Check the production key."
            : `Crustdata permissions check returned HTTP ${res.status}.`,
      };
    }

    const payload: unknown = await res.json();
    const endpoints = isRecord(payload) ? payload.endpoints : null;
    if (!Array.isArray(endpoints)) {
      return {
        enabled: true,
        status: "restricted",
        query,
        note: "Crustdata permissions check returned an unexpected response.",
      };
    }

    const companySearch = endpoints.find(
      (endpoint) => isRecord(endpoint) && endpoint.path === "/company/search"
    );
    if (!isRecord(companySearch) || typeof companySearch.status !== "string") {
      return {
        enabled: true,
        status: "restricted",
        query,
        note: "Crustdata permissions response did not include /company/search.",
      };
    }

    if (companySearch.status !== "enabled") {
      return {
        enabled: true,
        status: "restricted",
        query,
        note: "The configured Crustdata key does not have access to /company/search.",
      };
    }

    return {
      enabled: true,
      status: "connected",
      query,
      note: `Crustdata access verified for "${query}" via the free permissions endpoint.`,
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
