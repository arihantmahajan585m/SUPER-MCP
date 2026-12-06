"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

interface Citation {
  id: string;
  title: string;
  sourceType: string;
  href: string;
  score: number;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  provider?: string;
  citations?: Citation[];
}

const SUGGESTED_QUESTIONS = [
  "Which incidents need human approval?",
  "How does Proof of Resolution work?",
  "Summarize active vs resolved incidents",
  "How does SSRF protection work?",
];

export function AstraChatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "astra-welcome",
      role: "assistant",
      content:
        "Hi, I'm **Astra**, SUPER-MCP's RAG assistant. Ask about live incidents, pending human gates, or proof rules—I retrieve directly from PostgreSQL and system docs.",
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const msgCounterRef = useRef(0);

  function nextId(prefix: string) {
    msgCounterRef.current += 1;
    return `${prefix}-${msgCounterRef.current}`;
  }

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  async function askAstra(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: nextId("u"),
      role: "user",
      content: trimmed,
    };

    const nextHistory = [...messages, userMsg]
      .filter((m) => m.id !== "astra-welcome")
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/astra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          history: nextHistory,
        }),
      });

      const data = (await res.json()) as {
        answer?: string;
        error?: string;
        provider?: string;
        citations?: Citation[];
      };

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: nextId("a-err"),
            role: "assistant",
            content: data.error ?? "Astra could not process that request.",
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: nextId("a"),
            role: "assistant",
            content: data.answer ?? "No answer returned.",
            provider: data.provider,
            citations: data.citations ?? [],
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: nextId("a-net"),
          role: "assistant",
          content: "Network error reaching Astra RAG endpoint.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-9 right-5 z-50 flex flex-col items-end">
      {open && (
        <div className="mb-3 flex h-[480px] w-[min(92vw,390px)] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white/95 text-stone-900 shadow-2xl shadow-stone-900/15 backdrop-blur-xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-stone-200 bg-[#F8F6F1] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 text-xs font-bold text-white shadow-sm">
                ✦
              </span>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold tracking-tight text-stone-900">
                    Ask Astra
                  </span>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-emerald-800">
                    RAG LIVE
                  </span>
                </div>
                <p className="font-mono text-[10px] text-stone-500">
                  PostgreSQL Incidents + Docs
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setMessages([
                    {
                      id: "astra-welcome",
                      role: "assistant",
                      content:
                        "Chat cleared. Ask Astra about live incidents, pending approvals, or Proof-of-Resolution rules.",
                    },
                  ])
                }
                className="rounded-lg px-2 py-1 font-mono text-[10px] text-stone-500 transition hover:bg-stone-200/60 hover:text-stone-900 cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Astra chat"
                className="rounded-lg px-2 py-1 text-xs text-stone-500 transition hover:bg-stone-200/60 hover:text-stone-900 cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="mono-scroll flex-1 overflow-y-auto p-4 space-y-3.5 text-xs"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 leading-relaxed whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-stone-900 text-white"
                      : "border border-stone-200 bg-[#FAF9F6] text-stone-800"
                  }`}
                >
                  {msg.content}
                </div>

                {msg.role === "assistant" && msg.citations && msg.citations.length > 0 && (
                  <div className="mt-2 max-w-[92%] space-y-1">
                    <div className="font-mono text-[9px] uppercase tracking-wider text-stone-400">
                      RAG Retrieved Sources ({msg.provider ?? "rag"})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {msg.citations.map((cit) => (
                        <Link
                          key={cit.id}
                          href={cit.href}
                          className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-[10px] text-stone-700 transition hover:border-amber-400 hover:text-amber-900"
                        >
                          <span className="truncate max-w-[180px]">{cit.title}</span>
                          <span className="font-mono text-stone-400">{cit.score}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 font-mono text-[11px] text-amber-800">
                <span className="h-2 w-2 animate-pulse rounded-full bg-amber-600" />
                Retrieving live context & generating...
              </div>
            )}
          </div>

          {/* Quick Prompt Chips */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-stone-100 bg-[#FAF9F6] px-3 py-2">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => askAstra(q)}
                className="shrink-0 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[10px] text-stone-700 transition hover:border-amber-400 hover:text-amber-900 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askAstra(input);
            }}
            className="flex items-center gap-2 border-t border-stone-200 bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask doubts & explain resolutions..."
              className="flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-amber-700 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="rounded-xl bg-gradient-to-r from-amber-800 to-amber-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:from-amber-900 hover:to-amber-800 disabled:opacity-40 cursor-pointer"
            >
              Ask
            </button>
          </form>
        </div>
      )}

      {/* Floating Launcher Pill matching the reference screenshot */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="group inline-flex items-center gap-2.5 rounded-2xl border border-amber-300/80 bg-gradient-to-r from-amber-50 via-white to-amber-50 px-3.5 py-2 text-left shadow-lg shadow-stone-900/10 transition hover:border-amber-500 cursor-pointer"
      >
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 text-xs font-bold text-white shadow-xs">
          ✦
        </span>
        <span className="flex flex-col leading-tight">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-stone-900">
            <span>{open ? "Close Astra" : "Ask Astra"}</span>
            <span className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[8px] font-semibold uppercase text-amber-900">
              RAG AI
            </span>
          </span>
          <span className="text-[10px] text-stone-500">Ask doubts & inspect evidence</span>
        </span>
      </button>
    </div>
  );
}
