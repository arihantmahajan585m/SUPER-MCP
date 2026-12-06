import { lookup } from "node:dns/promises";
import { validatePublicHttpUrl } from "@/lib/validation/ssrf";

function isPrivateResolvedIp(ip: string): boolean {
  const clean = ip.toLowerCase().trim();
  if (clean === "::1" || clean === "::" || clean.startsWith("fe80:") || clean.startsWith("fc") || clean.startsWith("fd")) {
    return true;
  }
  const v4 = clean.startsWith("::ffff:") ? clean.slice(7) : clean;
  if (clean.startsWith("::ffff:") && v4.includes(":")) {
    const hexGroups = v4.split(":");
    if (hexGroups.length === 2 && hexGroups.every((g) => /^[0-9a-f]{1,4}$/.test(g))) {
      const hi = parseInt(hexGroups[0], 16);
      const lo = parseInt(hexGroups[1], 16);
      const parts = [(hi >> 8) & 0xff, hi & 0xff, (lo >> 8) & 0xff, lo & 0xff];
      const [a, b] = parts;
      return (
        a === 10 ||
        a === 127 ||
        a === 0 ||
        (a === 100 && b >= 64 && b <= 127) ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        a >= 224
      );
    }
  }
  const parts = v4.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return false;
  const [a, b] = parts;
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224
  );
}

export async function resolveAndValidatePublicUrl(rawUrl: string): Promise<{
  valid: boolean;
  normalizedUrl?: string;
  error?: string;
}> {
  const base = validatePublicHttpUrl(rawUrl);
  if (!base.valid || !base.normalizedUrl) {
    return base;
  }

  try {
    const host = new URL(base.normalizedUrl).hostname;
    const records = await lookup(host, { all: true });
    for (const rec of records) {
      if (isPrivateResolvedIp(rec.address)) {
        return {
          valid: false,
          error: "Resolved DNS address points to a private or reserved network.",
        };
      }
    }
  } catch {
    // Allow DNS failures to be handled downstream if offline/sandboxed
  }

  return base;
}
