import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { Message, Source } from "../types";

interface Props {
  messages: Message[];
  asking: boolean;
  error: string;
  hasReadyDocs: boolean;
  onAsk: (question: string) => void;
  onOpenSource: (source: Source, number: number) => void;
}

// turns "[1]" in the answer text into clickable citation chips
function withCitations(text: string, sources: Source[], open: Props["onOpenSource"]): ReactNode[] {
  return text.split(/(\[\d+\])/g).map((part, i) => {
    const match = part.match(/^\[(\d+)\]$/);
    const source = match ? sources[Number(match[1]) - 1] : undefined;
    if (!match || !source) return part;
    return (
      <button
        key={i}
        className="cite"
        aria-label={`Show source ${match[1]}: ${source.filename}`}
        onClick={() => open(source, Number(match[1]))}
      >
        {match[1]}
      </button>
    );
  });
}

export default function Chat({ messages, asking, error, hasReadyDocs, onAsk, onOpenSource }: Props) {
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, asking]);

  function send() {
    const q = draft.trim();
    if (!q || asking) return;
    setDraft("");
    onAsk(q);
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  return (
    <main className="chat">
      <div className="messages">
        {messages.length === 0 && (
          <div className="empty">
            <h1>{hasReadyDocs ? "What do you want to know?" : "Start with a document"}</h1>
            <p className="muted">
              {hasReadyDocs
                ? "Ask a question. Every answer links back to the passages it came from."
                : "Upload a PDF or text file on the left. Once it says Ready, you can ask questions about it."}
            </p>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            {m.role === "assistant" && m.sources
              ? withCitations(m.content, m.sources, onOpenSource)
              : m.content}
          </div>
        ))}

        {asking && <div className="msg assistant thinking">Searching your documents…</div>}
        {error && <p className="error" role="alert">{error}</p>}
        <div ref={endRef} />
      </div>

      <div className="composer">
        <textarea
          rows={2}
          value={draft}
          placeholder="Ask something about your documents"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKey}
        />
        <button className="primary" onClick={send} disabled={asking || !draft.trim()}>
          Ask
        </button>
      </div>
    </main>
  );
}
