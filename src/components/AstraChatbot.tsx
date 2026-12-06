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

export function AstraChatbot({ theme = "dark" }: { theme?: "light" | "dark" }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "astra-welcome",
      role: "assistant",
      content:
        "Hi, I'm **Astra**, SUPER-MCP's RAG assistant. I retrieve live incidents, evidence sources, audit logs, and platform guardrails in real time. Ask me anything!",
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

  const isLight = theme === "light";

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {open && (
        <div
          className={`mb-3 flex h-[500px] w-[min(92vw,390px)] flex-col overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-xl ${
            isLight
              ? "border-stone-200 bg-white/95 text-stone-900 shadow-stone-900/10"
              : "border-zinc-800 bg-[#0B0F17]/95 text-zinc-100 shadow-black/70"
          }`}
        >
          {/* Header */}
          <div
            className={`flex items-center justify-between border-b px-4 py-3 ${
              isLight
                ? "border-stone-200 bg-gradient-to-r from-amber-50/80 via-white to-emerald-50/70"
                : "border-zinc-800 bg-gradient-to-r from-emerald-950/50 via-zinc-950 to-sky-950/40"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-xs font-bold text-white shadow-sm">
                A
              </span>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold tracking-tight">Astra AI</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                      isLight
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                    }`}
                  >
                    RAG
                  </span>
                </div>
                <p
                  className={`font-mono text-[10px] ${
                    isLight ? "text-stone-500" : "text-zinc-400"
                  }`}
                >
                  Live Supabase + Docs Context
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
                        "Chat cleared. Ask Astra about live incidents, pending approvals, or SUPER-MCP architecture.",
                    },
                  ])
                }
                className={`rounded-lg px-2 py-1 font-mono text-[10px] transition cursor-pointer ${
                  isLight
                    ? "text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                    : "text-zinc-400 hover:bg-zinc-800 hover:text-white"
                }`}
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close Astra chat"
                className={`rounded-lg px-2 py-1 text-xs transition cursor-pointer ${
                  isLight
                    ? "text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                    : "text-zinc-400 hover:bg-zinc-800 hover:text-white"
                }`}
              >
                ✕
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className={`flex-1 overflow-y-auto p-4 space-y-3.5 text-xs ${
              isLight ? "mono-scroll" : "dark-scroll"
            }`}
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
                      ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white"
                      : isLight
                      ? "border border-stone-200 bg-stone-50 text-stone-800"
                      : "border border-zinc-800 bg-zinc-900/90 text-zinc-200"
                  }`}
                >
                  {msg.content}
                </div>

                {msg.role === "assistant" && msg.citations && msg.citations.length > 0 && (
                  <div className="mt-2 max-w-[92%] space-y-1">
                    <div
                      className={`font-mono text-[9px] uppercase tracking-wider ${
                        isLight ? "text-stone-400" : "text-zinc-500"
                      }`}
                    >
                      RAG Retrieved Context ({msg.provider ?? "rag"})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {msg.citations.map((cit) => (
                        <Link
                          key={cit.id}
                          href={cit.href}
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] transition ${
                            isLight
                              ? "border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100"
                              : "border-emerald-500/25 bg-emerald-500/10 text-emerald-300 hover:border-emerald-400"
                          }`}
                        >
                          <span className="truncate max-w-[180px]">{cit.title}</span>
                          <span className="font-mono opacity-60">{cit.score}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 font-mono text-[11px] text-emerald-500">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                Retrieving live context & generating...
              </div>
            )}
          </div>

          {/* Quick Prompt Chips */}
          <div
            className={`border-t px-3 py-2 flex gap-1.5 overflow-x-auto ${
              isLight ? "border-stone-100 bg-stone-50/60" : "border-zinc-800/80 bg-zinc-950/70"
            }`}
          >
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => askAstra(q)}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] transition cursor-pointer ${
                  isLight
                    ? "border-stone-200 bg-white text-stone-700 hover:border-emerald-400 hover:text-emerald-800"
                    : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-emerald-500/50 hover:text-emerald-300"
                }`}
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
            className={`flex items-center gap-2 border-t p-3 ${
              isLight ? "border-stone-200 bg-white" : "border-zinc-800 bg-zinc-950"
            }`}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Astra about incidents or rules..."
              className={`flex-1 rounded-xl border px-3 py-2 text-xs focus:outline-none ${
                isLight
                  ? "border-stone-200 bg-stone-50 text-stone-900 placeholder:text-stone-400 focus:border-emerald-500"
                  : "border-zinc-800 bg-zinc-900 text-white placeholder:text-zinc-500 focus:border-emerald-500"
              }`}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:from-emerald-400 hover:to-teal-400 disabled:opacity-40 cursor-pointer"
            >
              Ask
            </button>
          </form>
        </div>
      )}

      {/* Floating Launcher Pill */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="group inline-flex items-center gap-2.5 rounded-full border border-emerald-400/40 bg-gradient-to-r from-zinc-950 via-emerald-950 to-zinc-950 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-emerald-950/30 transition hover:scale-[1.02] hover:border-emerald-400 cursor-pointer"
      >
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-cyan-400 text-[11px] font-bold text-zinc-950">
          ✦
        </span>
        <span>{open ? "Close Astra" : "Ask Astra · RAG"}</span>
      </button>
    </div>
  );
}
