import { NextResponse } from "next/server";
import { z } from "zod";
import { retrieveAstraContext, type RagChunk } from "@/lib/rag/astra-retriever";
import {
  checkSlidingWindowRateLimit,
  extractClientIpFromHeaders,
} from "@/lib/security/rate-limit";

const requestSchema = z.object({
  question: z.string().trim().min(2, "Please enter a question.").max(800),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(2000),
      })
    )
    .max(8)
    .optional(),
});

function resolveAstraProvider(): {
  provider: "groq" | "gemini" | "offline-rag";
  apiKey: string | null;
  keySource: string;
} {
  const astraKey = process.env.ASTRA_API_KEY?.trim();
  if (astraKey) {
    if (astraKey.startsWith("AIza")) {
      return { provider: "gemini", apiKey: astraKey, keySource: "ASTRA_API_KEY" };
    }
    return { provider: "groq", apiKey: astraKey, keySource: "ASTRA_API_KEY" };
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    return { provider: "gemini", apiKey: geminiKey, keySource: "GEMINI_API_KEY" };
  }

  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    return { provider: "groq", apiKey: groqKey, keySource: "GROQ_API_KEY" };
  }

  return { provider: "offline-rag", apiKey: null, keySource: "none" };
}

function buildOfflineRagAnswer(question: string, chunks: RagChunk[]): string {
  if (chunks.length === 0) {
    return "I could not retrieve matching records from the live database or documentation right now.";
  }

  const top = chunks.slice(0, 3);
  const bullets = top
    .map((c) => `• **${c.title}**: ${c.content.slice(0, 260)}${c.content.length > 260 ? "..." : ""}`)
    .join("\n");

  return `Based on retrieved SUPER-MCP context for "${question}":\n\n${bullets}\n\n(Running in deterministic RAG mode — set \`GROQ_API_KEY\`, \`GEMINI_API_KEY\`, or \`ASTRA_API_KEY\` for conversational LLM synthesis.)`;
}

export async function POST(req: Request) {
  const clientIp = extractClientIpFromHeaders(req.headers);
  const rl = checkSlidingWindowRateLimit({
    key: `astra:${clientIp}`,
    limit: 25,
    windowMs: 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Astra rate limit exceeded. Please pause briefly before asking again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  const { question, history = [] } = parsed.data;
  const { chunks, corpusStats } = await retrieveAstraContext(question, 6);
  const providerInfo = resolveAstraProvider();

  const contextBlock = chunks
    .map(
      (c, i) =>
        `[${i + 1}] (${c.sourceType}) ${c.title}\nLink: ${c.href}\nContent: ${c.content}`
    )
    .join("\n\n");

  const systemPrompt = [
    "You are Astra, the RAG-powered Civic Intelligence Assistant inside SUPER-MCP.",
    "Answer the user's question concisely, accurately, and strictly grounded in the retrieved context below.",
    "Cite specific incident titles, statuses, or system rules in plain readable text without bracketed token markers like 【1†L1】.",
    "If the retrieved context does not contain enough information, state clearly what is missing instead of guessing.",
    "",
    "<retrieved_context>",
    contextBlock,
    "</retrieved_context>",
  ].join("\n");

  let answer = "";
  let usedProvider: string = providerInfo.provider;
  let modelName = "deterministic-rag-v1";

  if (providerInfo.provider === "groq" && providerInfo.apiKey) {
    modelName = process.env.ASTRA_MODEL?.trim() || process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b";
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${providerInfo.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: modelName,
          temperature: 0.2,
          max_tokens: 550,
          messages: [
            { role: "system", content: systemPrompt },
            ...history.slice(-4).map((m) => ({ role: m.role, content: m.content })),
            { role: "user", content: question },
          ],
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        answer = json.choices?.[0]?.message?.content?.trim() || "";
      }
    } catch {
      // Fall back to deterministic RAG summary below
    }
  } else if (providerInfo.provider === "gemini" && providerInfo.apiKey) {
    modelName = process.env.ASTRA_MODEL?.trim() || "gemini-2.5-flash";
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelName
        )}:generateContent?key=${encodeURIComponent(providerInfo.apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [
              ...history.slice(-4).map((m) => ({
                role: m.role === "assistant" ? "model" : "user",
                parts: [{ text: m.content }],
              })),
              { role: "user", parts: [{ text: question }] },
            ],
            generationConfig: { temperature: 0.2, maxOutputTokens: 550 },
          }),
          signal: AbortSignal.timeout(15000),
        }
      );

      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        answer =
          json.candidates?.[0]?.content?.parts
            ?.map((p) => p.text ?? "")
            .join("")
            .trim() || "";
      }
    } catch {
      // Fall back to deterministic RAG summary below
    }
  }

  if (!answer) {
    usedProvider = "offline-rag";
    modelName = "deterministic-rag-v1";
    answer = buildOfflineRagAnswer(question, chunks);
  }

  return NextResponse.json({
    answer,
    provider: usedProvider,
    keySource: providerInfo.keySource,
    model: modelName,
    corpusStats,
    citations: chunks.slice(0, 4).map((c) => ({
      id: c.id,
      title: c.title,
      sourceType: c.sourceType,
      href: c.href,
      score: c.score,
    })),
  });
}
