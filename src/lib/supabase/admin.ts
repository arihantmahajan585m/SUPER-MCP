function getSupabaseBaseUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return raw.replace(/\/+$/, "");
  }
}

export async function supabaseRestInsert<T = Record<string, unknown>>(
  table: string,
  payload: Record<string, unknown> | Record<string, unknown>[]
): Promise<{ data: T[] | null; error: string | null }> {
  const url = getSupabaseBaseUrl();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceKey) {
    return { data: null, error: "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local" };
  }

  const headers: Record<string, string> = {
    apikey: serviceKey,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };

  if (!serviceKey.startsWith("sb_secret_")) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }

  const res = await fetch(`${url}/rest/v1/${table}`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    return { data: null, error: `HTTP ${res.status} on ${table}: ${text}` };
  }

  const data = (await res.json()) as T[];
  return { data, error: null };
}

export async function supabaseRestSelect<T = Record<string, unknown>>(
  table: string,
  query = "select=*&order=created_at.desc&limit=50"
): Promise<{ data: T[]; error: string | null }> {
  const url = getSupabaseBaseUrl();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceKey) {
    return { data: [], error: "Missing Supabase credentials" };
  }

  const headers: Record<string, string> = {
    apikey: serviceKey,
  };

  if (!serviceKey.startsWith("sb_secret_")) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }

  const res = await fetch(`${url}/rest/v1/${table}?${query}`, {
    method: "GET",
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    return { data: [], error: `HTTP ${res.status} on ${table}: ${text}` };
  }

  const data = (await res.json()) as T[];
  return { data, error: null };
}
