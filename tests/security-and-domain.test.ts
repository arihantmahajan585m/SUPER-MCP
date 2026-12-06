import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  buildPublicSlug,
  canTransitionToResolved,
  formatCategoryLabel,
  PROBLEM_CATEGORIES,
} from "../src/lib/domain/incident.ts";
import { canEnableDemoOperatorLogin } from "../src/lib/domain/auth.ts";
import {
  checkSlidingWindowRateLimit,
  resetRateLimitStoreForTests,
} from "../src/lib/security/rate-limit.ts";
import {
  computeSha256Hex,
  verifyFileMagicBytes,
} from "../src/lib/storage/media-validation.ts";
import {
  safePublicUrlSchema,
  validatePublicHttpUrl,
} from "../src/lib/validation/ssrf.ts";
import { checkCrustdataContext } from "../src/lib/adapters/sponsors.ts";

describe("SSRF Protection", () => {
  it("allows valid public HTTP and HTTPS URLs on standard ports", () => {
    const res = validatePublicHttpUrl("https://example.org/civic-notice?id=42");
    assert.equal(res.valid, true);
    assert.equal(res.normalizedUrl, "https://example.org/civic-notice?id=42");
  });

  it("blocks localhost, RFC1918, metadata, obscured IPs, credentials, and custom ports", () => {
    const blocked = [
      "http://localhost/admin",
      "http://127.0.0.1/internal",
      "http://10.0.0.5/secret",
      "http://172.16.4.1/panel",
      "http://192.168.1.1/router",
      "http://169.254.169.254/latest/meta-data",
      "http://[::1]/loopback",
      "http://[::ffff:127.0.0.1]/mapped",
      "http://2130706433/decimal",
      "http://0x7f000001/hex",
      "https://user:pass@example.org/auth",
      "https://example.org:8443/custom-port",
      "file:///etc/passwd",
    ];
    for (const url of blocked) {
      const check = validatePublicHttpUrl(url);
      assert.equal(check.valid, false, `Expected URL to be blocked: ${url}`);
    }
  });
});

describe("Crustdata permissions health check", () => {
  const originalApiKey = process.env.CRUSTDATA_API_KEY;
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    if (originalApiKey === undefined) {
      delete process.env.CRUSTDATA_API_KEY;
    } else {
      process.env.CRUSTDATA_API_KEY = originalApiKey;
    }
    globalThis.fetch = originalFetch;
  });

  it("uses the free permissions endpoint and reports enabled company search access", async () => {
    process.env.CRUSTDATA_API_KEY = "test-key";
    let requestUrl = "";
    let requestHeaders: HeadersInit | undefined;
    globalThis.fetch = async (input, init) => {
      requestUrl = String(input);
      requestHeaders = init?.headers;
      return new Response(
        JSON.stringify({
          endpoints: [{ path: "/company/search", status: "enabled" }],
        }),
        { status: 200 }
      );
    };

    const result = await checkCrustdataContext("Municipal utility civic response");

    assert.equal(
      requestUrl,
      "https://api.crustdata.com/account/endpoints?path=%2Fcompany%2Fsearch"
    );
    assert.equal(new Headers(requestHeaders).get("x-api-version"), "2025-11-01");
    assert.equal(new Headers(requestHeaders).get("authorization"), "Bearer test-key");
    assert.equal(result.status, "connected");
  });

  it("reports restricted when company search is disabled for the key", async () => {
    process.env.CRUSTDATA_API_KEY = "test-key";
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          endpoints: [{ path: "/company/search", status: "disabled" }],
        }),
        { status: 200 }
      );

    const result = await checkCrustdataContext("Municipal utility civic response");

    assert.equal(result.status, "restricted");
    assert.match(result.note, /does not have access to \/company\/search/);
  });
});

describe("Two-Lock Proof-of-Resolution State Machine", () => {
  it("blocks resolution if human approval or proof is missing", () => {
    assert.equal(
      canTransitionToResolved({
        currentStatus: "coordinating",
        hasVerifiedProofOfResolution: false,
        hasHumanApproval: true,
      }).allowed,
      false
    );

    assert.equal(
      canTransitionToResolved({
        currentStatus: "coordinating",
        hasVerifiedProofOfResolution: true,
        hasHumanApproval: false,
      }).allowed,
      false
    );

    assert.equal(
      canTransitionToResolved({
        currentStatus: "rejected",
        hasVerifiedProofOfResolution: true,
        hasHumanApproval: true,
      }).allowed,
      false
    );
  });

  it("allows transition to resolved only when both locks are satisfied", () => {
    assert.equal(
      canTransitionToResolved({
        currentStatus: "coordinating",
        hasVerifiedProofOfResolution: true,
        hasHumanApproval: true,
      }).allowed,
      true
    );
  });
});

describe("Demo moderator login policy", () => {
  it("requires a configured password and is always disabled in production", () => {
    assert.equal(canEnableDemoOperatorLogin("development", undefined), false);
    assert.equal(canEnableDemoOperatorLogin("development", "  "), false);
    assert.equal(canEnableDemoOperatorLogin("development", "local-secret"), true);
    assert.equal(canEnableDemoOperatorLogin("production", "local-secret"), false);
  });
});

describe("Sliding-Window Rate Limiter", () => {
  afterEach(() => {
    resetRateLimitStoreForTests();
  });

  it("enforces request limits and resets after window expires", () => {
    const base = 1_700_000_000_000;
    assert.equal(
      checkSlidingWindowRateLimit({ key: "ip:1", limit: 2, windowMs: 10_000, nowMs: base }).allowed,
      true
    );
    assert.equal(
      checkSlidingWindowRateLimit({ key: "ip:1", limit: 2, windowMs: 10_000, nowMs: base + 100 }).allowed,
      true
    );
    const blocked = checkSlidingWindowRateLimit({
      key: "ip:1",
      limit: 2,
      windowMs: 10_000,
      nowMs: base + 200,
    });
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds >= 1);

    const afterWindow = checkSlidingWindowRateLimit({
      key: "ip:1",
      limit: 2,
      windowMs: 10_000,
      nowMs: base + 10_001,
    });
    assert.equal(afterWindow.allowed, true);
  });
});

describe("Media Verification & Incident Zod Schema", () => {
  it("verifies PNG/JPEG/PDF magic bytes and rejects spoofed binaries", () => {
    const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 1]);
    assert.equal(verifyFileMagicBytes(pngHeader, "image/png"), true);
    assert.equal(verifyFileMagicBytes(pngHeader, "image/jpeg"), false);

    const htmlSpoof = new TextEncoder().encode("<html><script>alert(1)</script></html>");
    assert.equal(verifyFileMagicBytes(htmlSpoof, "image/png"), false);
    assert.equal(computeSha256Hex(pngHeader).length, 64);
  });

  it("exposes all 7 civic problem categories and validates public URL Zod schema", () => {
    assert.equal(PROBLEM_CATEGORIES.length, 7);
    assert.equal(safePublicUrlSchema.safeParse("https://example.org/civic").success, true);
    assert.equal(safePublicUrlSchema.safeParse("http://127.0.0.1/secret").success, false);
  });

  it("formats categories and builds stable public certificate slugs", () => {
    assert.equal(formatCategoryLabel("damaged_roads_potholes"), "Damaged Roads Potholes");
    assert.equal(
      buildPublicSlug("Sector 14 Storm Drain", "abcdef12-9999"),
      "sector-14-storm-drain-abcdef12"
    );
  });
});
