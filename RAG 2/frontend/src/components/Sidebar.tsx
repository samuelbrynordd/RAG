import type { ChangeEvent } from "react";
import type { Conversation, Doc } from "../types";

interface Props {
  docs: Doc[];
  conversations: Conversation[];
  activeId: number | null;
  onUpload: (file: File) => void;
  onDelete: (id: number) => void;
  onSelect: (id: number) => void;
  onNew: () => void;
  onLogout: () => void;
}

const statusText: Record<Doc["status"], string> = {
  processing: "Reading…",
  ready: "Ready",
  failed: "Failed. Delete it and upload again.",
};

export default function Sidebar(p: Props) {
  function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) p.onUpload(file);
    e.target.value = ""; // allow choosing the same file again
  }

  return (
    <aside className="sidebar">
      <h2 className="brand">Research Assistant</h2>

      <section>
        <h3>Documents</h3>
        <label className="upload">
          Upload PDF or TXT
          <input type="file" accept=".pdf,.txt,application/pdf,text/plain" hidden onChange={pick} />
        </label>
        {p.docs.length === 0 && <p className="muted small">No documents yet.</p>}
        <ul className="list">
          {p.docs.map((d) => (
            <li key={d.id}>
              <div className="grow">
                <span className="name" title={d.filename}>{d.filename}</span>
                <span className={`status ${d.status}`}>{statusText[d.status]}</span>
              </div>
              <button
                className="icon"
                aria-label={`Delete ${d.filename}`}
                onClick={() => p.onDelete(d.id)}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="grow-section">
        <div className="row">
          <h3>Past questions</h3>
          <button className="link" onClick={p.onNew}>New question</button>
        </div>
        {p.conversations.length === 0 && <p className="muted small">Nothing asked yet.</p>}
        <ul className="list">
          {p.conversations.map((c) => (
            <li key={c.id}>
              <button
                className={`conv${c.id === p.activeId ? " active" : ""}`}
                onClick={() => p.onSelect(c.id)}
              >
                {c.title}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <button className="link logout" onClick={p.onLogout}>Sign out</button>
    </aside>
  );
}
