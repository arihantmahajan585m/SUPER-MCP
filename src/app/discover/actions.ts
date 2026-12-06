"use server";

import { headers } from "next/headers";
import type { DiscoverActionState } from "@/lib/domain/discover";
import { runDiscoverPipeline } from "@/lib/server/discover-pipeline";

export type { DiscoverActionState } from "@/lib/domain/discover";

export async function submitDiscoverIncident(
  previousState: DiscoverActionState,
  formData: FormData
): Promise<DiscoverActionState> {
  void previousState;
  return runDiscoverPipeline(formData, await headers());
}
