import { NextResponse } from "next/server";
import { createSignedEvidenceUrl } from "@/lib/storage/evidence-storage";

const SAFE_PATH_REGEX = /^(initial_report|proof_of_resolution)\/[a-zA-Z0-9._-]+$/;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const path = (searchParams.get("path") ?? "").trim();

  if (!path || path.includes("..") || !SAFE_PATH_REGEX.test(path)) {
    return NextResponse.json({ error: "Invalid evidence storage path." }, { status: 400 });
  }

  const signedUrl = await createSignedEvidenceUrl(path, 300);
  if (!signedUrl) {
    return NextResponse.json({ error: "Evidence file unavailable." }, { status: 404 });
  }

  return NextResponse.redirect(signedUrl, 302);
}
