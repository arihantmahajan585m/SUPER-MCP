interface BucketEntry {
  timestamps: number[];
}

const store = new Map<string, BucketEntry>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkSlidingWindowRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
  nowMs?: number;
}): RateLimitResult {
  const now = params.nowMs ?? Date.now();
  const cutoff = now - params.windowMs;
  const entry = store.get(params.key) ?? { timestamps: [] };
  const active = entry.timestamps.filter((t) => t > cutoff);

  if (active.length >= params.limit) {
    const oldest = active[0] ?? now;
    const retryAfterMs = Math.max(1000, oldest + params.windowMs - now);
    store.set(params.key, { timestamps: active });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  active.push(now);
  store.set(params.key, { timestamps: active });

  // Prevent unbounded growth in long-lived server processes
  if (store.size > 5000) {
    for (const [k, v] of store.entries()) {
      if (v.timestamps.every((t) => t <= cutoff)) {
        store.delete(k);
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, params.limit - active.length),
    retryAfterSeconds: 0,
  };
}

export function extractClientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return headers.get("x-real-ip")?.trim() || "local";
}

export function resetRateLimitStoreForTests(): void {
  store.clear();
}
