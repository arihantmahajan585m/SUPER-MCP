import { NextResponse } from "next/server";
import type { DiscoverStreamMessage } from "@/lib/domain/discover";
import { runDiscoverPipeline } from "@/lib/server/discover-pipeline";

function encodeMessage(message: DiscoverStreamMessage): Uint8Array {
  return new TextEncoder().encode(`${JSON.stringify(message)}\n`);
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart/form-data submission." }, { status: 400 });
  }

  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      let activeStep: number | undefined;
      const send = (message: DiscoverStreamMessage) => {
        controller.enqueue(encodeMessage(message));
      };

      void runDiscoverPipeline(formData, request.headers, (step, status) => {
        activeStep = status === "running" ? step : activeStep;
        send({ type: "progress", step, status });
      })
        .then((state) => {
          if (!state.ok && activeStep !== undefined) {
            send({ type: "progress", step: activeStep, status: "failed" });
          }
          send({ type: "complete", state });
          controller.close();
        })
        .catch((error: unknown) => {
          console.error("Discover pipeline failed", error);
          send({
            type: "error",
            error: "Verification could not finish. Please retry; if it continues, contact support.",
            step: activeStep,
          });
          controller.close();
        });
    },
  });

  return new Response(body, {
    headers: {
      "Cache-Control": "no-cache, no-transform",
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "X-Accel-Buffering": "no",
    },
  });
}
