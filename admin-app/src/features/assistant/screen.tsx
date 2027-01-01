"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Send, Square } from "lucide-react";
import { toast } from "sonner";
import { ConfirmAction } from "@/blocks/confirm-action";
import { StatusBadge } from "@/blocks/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { act } from "@/core/notify";
import { invalidateQueries } from "@/core/query";
import { extractActions } from "./actions";
import { messages as text } from "./messages";
import { useMessages } from "@/core/i18n";
import { readEvents } from "./stream";
import "./assistant.css";

type Message = { id: number; role: "user" | "assistant"; text: string; tools: string[]; streaming?: boolean; error?: string };

const KEY_STORAGE = "admin-ai-key";

export default function AssistantScreen() {
  const tx = useMessages(text);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  // Read once on the client; the key field is hidden on first render, so there is no hydration mismatch.
  const [apiKey, setApiKey] = useState(() => {
    try { return typeof window === "undefined" ? "" : sessionStorage.getItem(KEY_STORAGE) ?? ""; } catch { return ""; }
  });
  const [showKey, setShowKey] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  useEffect(() => end.current?.scrollIntoView({ block: "end" }), [messages]);

  const patch = (id: number, fn: (m: Message) => Message) => setMessages((all) => all.map((m) => (m.id === id ? fn(m) : m)));

  async function send(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    const userMsg: Message = { id: nextId.current++, role: "user", text: q, tools: [] };
    const botId = nextId.current++;
    const history = messages.filter((m) => !m.error && m.text).slice(-8).map((m) => ({ role: m.role, content: m.text }));
    setMessages((all) => [...all, userMsg, { id: botId, role: "assistant", text: "", tools: [], streaming: true }]);
    setInput("");
    setBusy(true);
    const ctl = new AbortController();
    abort.current = ctl;
    try {
      const res = await fetch("/api/proxy/admin/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: q, history, apiKey: apiKey || undefined }),
        signal: ctl.signal,
      });
      if (res.status === 401 && !res.headers.get("content-type")?.includes("json")) { router.replace("/login"); return; }
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        patch(botId, (m) => ({ ...m, streaming: false, error: err.error ?? tx.httpError(res.status) }));
        return;
      }
      for await (const ev of readEvents(res)) {
        if ("delta" in ev) patch(botId, (m) => ({ ...m, text: m.text + ev.delta }));
        else if ("tool" in ev) patch(botId, (m) => ({ ...m, tools: [...m.tools, ev.tool.label] }));
        else if ("error" in ev) patch(botId, (m) => ({ ...m, error: ev.error }));
      }
      patch(botId, (m) => ({ ...m, streaming: false }));
    } catch (e) {
      const aborted = e instanceof DOMException && e.name === "AbortError";
      patch(botId, (m) => ({ ...m, streaming: false, error: aborted ? undefined : tx.interrupted }));
    } finally {
      setBusy(false);
      abort.current = null;
    }
  }

  function saveKey(v: string) {
    setApiKey(v);
    try {
      if (v) sessionStorage.setItem(KEY_STORAGE, v);
      else sessionStorage.removeItem(KEY_STORAGE);
    } catch { /* storage unavailable */ }
  }

  return (
    <div className="assistant-screen">
      <div className="chat-log" role="log" aria-live="polite">
        {messages.length === 0 ? (
          <div className="chat-welcome">
            <p className="chat-welcome__text">{tx.welcome}</p>
            <div className="chat-welcome__suggestions">
              {tx.suggestions.map((s) => <Button key={s} variant="outline" size="sm" onClick={() => void send(s)}>{s}</Button>)}
            </div>
          </div>
        ) : messages.map((m) => <Bubble key={m.id} m={m} />)}
        <div ref={end} />
      </div>

      {showKey ? (
        <div className="chat-key">
          <Input type="password" autoComplete="off" placeholder={tx.keyPlaceholder} aria-label={tx.keyAria} value={apiKey} onChange={(e) => saveKey(e.target.value)} className="chat-key__input" />
        </div>
      ) : null}
      <form className="chat-composer" onSubmit={(e) => { e.preventDefault(); void send(input); }}>
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(input); } }}
          placeholder={tx.question}
          aria-label={tx.questionAria}
          rows={2}
          className="chat-composer__input"
        />
        <Button type="button" variant="ghost" size="icon" aria-label={tx.keyToggle} aria-pressed={showKey} onClick={() => setShowKey((v) => !v)}><KeyRound /></Button>
        {busy ? (
          <Button type="button" variant="outline" onClick={() => abort.current?.abort()}><Square data-icon="inline-start" /> {tx.stop}</Button>
        ) : (
          <Button type="submit" disabled={!input.trim()}><Send data-icon="inline-start" /> {tx.send}</Button>
        )}
      </form>
    </div>
  );
}

function Bubble({ m }: { m: Message }) {
  const tx = useMessages(text);
  if (m.role === "user") {
    return <div className="chat-message--user">{m.text}</div>;
  }
  const { clean, actions } = extractActions(m.text, tx);
  return (
    <article className="chat-message--assistant" aria-label={tx.replyAria}>
      {m.tools.length ? <div className="chat-message__tools">{m.tools.map((t, i) => <StatusBadge key={i} tone="info">{t}</StatusBadge>)}</div> : null}
      {clean ? <RichText text={clean} /> : m.streaming ? <p className="chat-message__pending">{tx.analysing}</p> : null}
      {m.error ? <p role="alert" className="chat-message__error">{m.error}</p> : null}
      {!m.streaming && actions.length ? (
        <div className="chat-actions">
          <div className="chat-actions__title">{tx.proposed}</div>
          <div className="chat-actions__list">
            {actions.map((a) => (
              <ConfirmAction
                key={a.tag}
                destructive={a.destructive}
                trigger={<Button variant={a.destructive ? "destructive" : "outline"} size="sm">{a.label}</Button>}
                title={tx.runTitle}
                description={tx.runDesc(a.label)}
                confirmLabel={tx.run}
                onConfirm={async () => { if (await act(a.run, tx.done)) invalidateQueries(""); else toast.message(tx.notApplied); }}
              />
            ))}
          </div>
        </div>
      ) : null}
    </article>
  );
}

/** Minimal, safe rendering: paragraphs, bullet lists, **bold** and `code`. Never uses innerHTML. */
function RichText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  return (
    <div className="rich-text">
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        if (lines.every((l) => /^\s*[-*]\s+/.test(l))) {
          return <ul key={i} className="rich-text__list">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-*]\s+/, ""))}</li>)}</ul>;
        }
        return <p key={i} className="rich-text__paragraph">{inline(block)}</p>;
      })}
    </div>
  );
}

function inline(s: string): React.ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={i} className="rich-text__code">{part.slice(1, -1)}</code>;
    return part;
  });
}
