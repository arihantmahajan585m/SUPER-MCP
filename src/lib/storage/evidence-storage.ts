import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  ALLOWED_EVIDENCE_MIMES,
  EVIDENCE_BUCKET,
  MAX_EVIDENCE_BYTES,
} from "./media-validation";

export {
  ALLOWED_EVIDENCE_MIMES,
  computeSha256Hex,
  EVIDENCE_BUCKET,
  extensionForMime,
  MAX_EVIDENCE_BYTES,
  mediaTypeForMime,
  verifyFileMagicBytes,
} from "./media-validation";

let bucketVerified = false;

export async function ensureEvidenceBucket(): Promise<{ ok: boolean; error?: string }> {
  const admin = getSupabaseAdminClient();
  if (!admin) return { ok: false, error: "Supabase admin client unavailable." };

  if (bucketVerified) return { ok: true };

  const { data: buckets, error: listErr } = await admin.storage.listBuckets();
  if (listErr) {
    return { ok: false, error: listErr.message };
  }

  const exists = (buckets ?? []).some((b) => b.name === EVIDENCE_BUCKET);
  if (!exists) {
    const { error: createErr } = await admin.storage.createBucket(EVIDENCE_BUCKET, {
      public: false,
      fileSizeLimit: MAX_EVIDENCE_BYTES,
      allowedMimeTypes: Array.from(ALLOWED_EVIDENCE_MIMES),
    });
    if (createErr && !createErr.message.toLowerCase().includes("already exists")) {
      return { ok: false, error: createErr.message };
    }
  }

  bucketVerified = true;
  return { ok: true };
}

export async function createSignedEvidenceUrl(
  storagePath: string,
  expiresInSeconds = 300
): Promise<string | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;

  const { data, error } = await admin.storage
    .from(EVIDENCE_BUCKET)
    .createSignedUrl(storagePath, expiresInSeconds);

  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}
