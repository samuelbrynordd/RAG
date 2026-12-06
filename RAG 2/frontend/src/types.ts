export interface Doc {
  id: number;
  filename: string;
  status: "processing" | "ready" | "failed";
}

export interface Source {
  id: number;
  documentId: number;
  filename: string;
  page: number | null;
  content: string;
}

export interface Message {
  role: "user" | "assistant";
  content: string;
  sources?: Source[] | null;
}

export interface Conversation {
  id: number;
  title: string;
}

export interface ChatResponse {
  conversationId: number;
  answer: string;
  sources: Source[];
}
