import { z } from "zod";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "::",
  "169.254.169.254",
  "metadata.google.internal",
  "metadata.goog",
]);

function isPrivateIpv4Nums(nums: number[]): boolean {
  if (nums.length !== 4 || nums.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b, c] = nums;
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 100 && b >= 64 && b <= 127) || // Carrier-grade NAT 100.64.0.0/10
    (a === 169 && b === 254) || // Link-local & cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 198 && (b === 18 || b === 19)) || // Benchmarking
    a >= 224 // Multicast / reserved
  );
}

function isPrivateIpv4(hostname: string): boolean {
  const parts = hostname.split(".");
  if (parts.length !== 4) return false;
  // Reject octal/hex/leading-zero IPv4 notations (e.g., 0177.0.0.1 or 0x7f.0.0.1)
  if (parts.some((p) => !/^(0|[1-9]\d{0,2})$/.test(p))) {
    return false;
  }
  return isPrivateIpv4Nums(parts.map(Number));
}

function isObscuredIpLiteral(hostname: string): boolean {
  const clean = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  // Single integer IP (e.g., 2130706433) or hex IP (0x7f000001)
  if (/^\d+$/.test(clean) || /^0x[0-9a-f]+$/i.test(clean)) return true;
  // Octal or hex dotted notation (e.g., 0177.0.0.1 or 0x7f.1)
  const parts = clean.split(".");
  if (
    parts.length >= 2 &&
    parts.length <= 4 &&
    parts.every((p) => /^0[0-7]+$/.test(p) || /^0x[0-9a-f]+$/i.test(p) || /^\d+$/.test(p))
  ) {
    if (parts.length !== 4 || parts.some((p) => /^0\d+$/.test(p) || /^0x/i.test(p))) {
      return true;
    }
  }
  return false;
}

function isPrivateOrReservedIpv6(hostname: string): boolean {
  const clean = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!clean.includes(":")) return false;
  if (clean === "::" || clean === "::1" || clean === "0:0:0:0:0:0:0:1") return true;
  if (clean.startsWith("fe80:") || clean.startsWith("fc") || clean.startsWith("fd")) return true;
  if (clean.startsWith("::ffff:")) {
    const mapped = clean.slice("::ffff:".length);
    if (isPrivateIpv4(mapped) || isObscuredIpLiteral(mapped)) return true;
    // WHATWG URL parser normalizes ::ffff:127.0.0.1 -> ::ffff:7f00:1
    const hexGroups = mapped.split(":");
    if (hexGroups.length === 2 && hexGroups.every((g) => /^[0-9a-f]{1,4}$/.test(g))) {
      const hi = parseInt(hexGroups[0], 16);
      const lo = parseInt(hexGroups[1], 16);
      const octets = [(hi >> 8) & 0xff, hi & 0xff, (lo >> 8) & 0xff, lo & 0xff];
      if (isPrivateIpv4Nums(octets)) return true;
    }
  }
  return false;
}

export function validatePublicHttpUrl(rawUrl: string): {
  valid: boolean;
  normalizedUrl?: string;
  error?: string;
} {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, error: "Invalid URL format." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { valid: false, error: "Only HTTP and HTTPS URLs are allowed." };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: "Embedded credentials in URLs are blocked." };
  }

  if (parsed.port && parsed.port !== "80" && parsed.port !== "443") {
    return { valid: false, error: "Non-standard ports are blocked." };
  }

  const host = parsed.hostname.toLowerCase();
  const bareHost = host.replace(/^\[|\]$/g, "");
  if (
    BLOCKED_HOSTNAMES.has(bareHost) ||
    bareHost.endsWith(".local") ||
    bareHost.endsWith(".internal") ||
    bareHost.endsWith(".localhost") ||
    isObscuredIpLiteral(bareHost) ||
    isPrivateIpv4(bareHost) ||
    isPrivateOrReservedIpv6(bareHost)
  ) {
    return {
      valid: false,
      error: "Private, loopback, obscured, and internal network URLs are blocked.",
    };
  }

  return { valid: true, normalizedUrl: parsed.toString() };
}

export const safePublicUrlSchema = z.string().refine((val) => validatePublicHttpUrl(val).valid, {
  message: "URL must be a valid public HTTP/HTTPS address.",
});
