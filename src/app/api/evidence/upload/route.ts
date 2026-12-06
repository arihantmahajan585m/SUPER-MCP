import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import {
  checkSlidingWindowRateLimit,
  extractClientIpFromHeaders,
} from "@/lib/security/rate-limit";
import {
  ALLOWED_EVIDENCE_MIMES,
  computeSha256Hex,
  ensureEvidenceBucket,
  EVIDENCE_BUCKET,
  extensionForMime,
  MAX_EVIDENCE_BYTES,
  mediaTypeForMime,
  verifyFileMagicBytes,
} from "@/lib/storage/evidence-storage";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getAuthenticatedOperator } from "@/lib/supabase/auth";

export async function POST(req: Request) {
  const clientIp = extractClientIpFromHeaders(req.headers);
  const rl = checkSlidingWindowRateLimit({
    key: `upload:${clientIp}`,
    limit: 20,
    windowMs: 10 * 60 * 1000,
  });

  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Upload rate limit exceeded. Please wait before uploading again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const operator = await getAuthenticatedOperator();
  if (!operator) {
    return NextResponse.json({ error: "Sign in before uploading evidence." }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart/form-data upload." }, { status: 400 });
  }

  const file = formData.get("file");
  const stageRaw = String(formData.get("stage") ?? "initial_report");
  const stage = stageRaw === "proof_of_resolution" ? "proof_of_resolution" : "initial_report";
  if (stage === "proof_of_resolution" && !operator.isModerator) {
    return NextResponse.json(
      { error: "Moderator authentication is required to upload resolution proof." },
      { status: 403 }
    );
  }

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }

  if (file.size === 0 || file.size > MAX_EVIDENCE_BYTES) {
    return NextResponse.json(
      { error: "File must be non-empty and at most 5 MB." },
      { status: 400 }
    );
  }

  if (!ALLOWED_EVIDENCE_MIMES.has(file.type)) {
    return NextResponse.json(
      { error: "Only JPEG, PNG, WebP images and PDF documents are allowed." },
      { status: 400 }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!verifyFileMagicBytes(bytes, file.type)) {
    return NextResponse.json(
      { error: "File signature does not match declared MIME type." },
      { status: 400 }
    );
  }

  const contentHash = computeSha256Hex(bytes);
  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase Storage is not configured." }, { status: 500 });
  }

  // Block reusing the exact same Proof of Resolution image across multiple incidents
  if (stage === "proof_of_resolution") {
    const { data: existingProof, error: existingProofError } = await admin
      .from("evidence_items")
      .select("id, incident_id")
      .eq("evidence_stage", "proof_of_resolution")
      .eq("content_hash", contentHash)
      .limit(1);

    if (existingProofError) {
      return NextResponse.json(
        { error: `Could not check for duplicate proof: ${existingProofError.message}` },
        { status: 500 }
      );
    }

    if (existingProof && existingProof.length > 0) {
      return NextResponse.json(
        {
          error:
            "Duplicate proof rejected: this file's SHA-256 content hash was already submitted on another incident.",
        },
        { status: 409 }
      );
    }
  }

  const bucketReady = await ensureEvidenceBucket();
  if (!bucketReady.ok) {
    return NextResponse.json(
      { error: bucketReady.error ?? "Failed to initialize private storage bucket." },
      { status: 500 }
    );
  }

  const ext = extensionForMime(file.type);
  const storagePath = `${stage}/${Date.now()}-${randomUUID()}.${ext}`;

  const { error: uploadErr } = await admin.storage
    .from(EVIDENCE_BUCKET)
    .upload(storagePath, bytes, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadErr) {
    return NextResponse.json({ error: uploadErr.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    storagePath,
    contentHash,
    mediaType: mediaTypeForMime(file.type),
    bytes: file.size,
  });
}
