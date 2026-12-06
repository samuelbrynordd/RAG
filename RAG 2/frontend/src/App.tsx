import { useCallback, useEffect, useState } from "react";
import { api, getToken, setToken } from "./api";
import type { Conversation, Doc, Message, Source } from "./types";
import AuthScreen from "./components/AuthScreen";
import Sidebar from "./components/Sidebar";
import Chat from "./components/Chat";
import SourcePanel from "./components/SourcePanel";

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

export default function App() {
  const [authed, setAuthed] = useState(Boolean(getToken()));
  const [docs, setDocs] = useState<Doc[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [openSource, setOpenSource] = useState<{ source: Source; number: number } | null>(null);

  const loadDocs = useCallback(async () => {
    try {
      setDocs(await api.documents());
    } catch {
      /* the next action will surface any real problem */
    }
  }, []);

  const loadConversations = useCallback(async () => {
    try {
      setConversations(await api.conversations());
    } catch {
      /* same as above */
    }
  }, []);

  // log out automatically when the API says our token is no longer valid
  useEffect(() => {
    const onLogout = () => setAuthed(false);
    window.addEventListener("auth:logout", onLogout);
    return () => window.removeEventListener("auth:logout", onLogout);
  }, []);

  useEffect(() => {
    if (authed) {
      loadDocs();
      loadConversations();
    }
  }, [authed, loadDocs, loadConversations]);

  // while any document is still being processed, check its status every 3 seconds
  useEffect(() => {
    if (!docs.some((d) => d.status === "processing")) return;
    const timer = setInterval(loadDocs, 3000);
    return () => clearInterval(timer);
  }, [docs, loadDocs]);

  async function handleUpload(file: File) {
    setError("");
    try {
      await api.upload(file);
      await loadDocs();
    } catch (e) {
      setError(errorText(e));
    }
  }

  async function handleDelete(id: number) {
    try {
      await api.deleteDocument(id);
      await loadDocs();
    } catch (e) {
      setError(errorText(e));
    }
  }

  async function openConversation(id: number) {
    setError("");
    setOpenSource(null);
    try {
      const stored = await api.conversation(id);
      setMessages(stored.map((m) => ({ role: m.role, content: m.content, sources: m.sources })));
      setActiveId(id);
    } catch (e) {
      setError(errorText(e));
    }
  }

  function newChat() {
    setActiveId(null);
    setMessages([]);
    setOpenSource(null);
    setError("");
  }

  async function ask(question: string) {
    setError("");
    setMessages((m) => [...m, { role: "user", content: question }]);
    setAsking(true);
    try {
      const res = await api.ask(question, activeId ?? undefined);
      setActiveId(res.conversationId);
      setMessages((m) => [...m, { role: "assistant", content: res.answer, sources: res.sources }]);
      loadConversations();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setAsking(false);
    }
  }

  function logout() {
    setToken(null);
    setAuthed(false);
    setDocs([]);
    setConversations([]);
    newChat();
  }

  if (!authed) return <AuthScreen onAuthed={() => setAuthed(true)} />;

  return (
    <div className={`app${openSource ? " with-source" : ""}`}>
      <Sidebar
        docs={docs}
        conversations={conversations}
        activeId={activeId}
        onUpload={handleUpload}
        onDelete={handleDelete}
        onSelect={openConversation}
        onNew={newChat}
        onLogout={logout}
      />
      <Chat
        messages={messages}
        asking={asking}
        error={error}
        hasReadyDocs={docs.some((d) => d.status === "ready")}
        onAsk={ask}
        onOpenSource={(source, number) => setOpenSource({ source, number })}
      />
      {openSource && (
        <SourcePanel
          source={openSource.source}
          number={openSource.number}
          onClose={() => setOpenSource(null)}
        />
      )}
    </div>
  );
}
