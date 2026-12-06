import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { pool } from "../db";
import { embedQuery, getLLM } from "../llm";

export interface Source {
  id: number;
  documentId: number;
  filename: string;
  page: number | null;
  content: string;
}

const State = Annotation.Root({
  question: Annotation<string>(),
  query: Annotation<string>(),
  userId: Annotation<number>(),
  sources: Annotation<Source[]>(),
  sufficient: Annotation<boolean>(),
  retries: Annotation<number>(),
  answer: Annotation<string>(),
});
type S = typeof State.State;

const formatContext = (sources: Source[]) =>
  sources.map((s, i) => `[${i + 1}] (${s.filename}, p.${s.page ?? "?"}) ${s.content}`).join("\n\n");

// 1. retrieve top chunks for this user only
async function retrieve(s: S) {
  const vec = await embedQuery(s.query);
  const { rows } = await pool.query(
    `SELECT c.id, c.document_id AS "documentId", d.filename, c.page, c.content
     FROM chunks c JOIN documents d ON d.id = c.document_id
     WHERE c.user_id = $1
     ORDER BY c.embedding <=> $2::vector
     LIMIT 6`,
    [s.userId, `[${vec.join(",")}]`]
  );
  return { sources: rows as Source[] };
}

// 2. grade: are the retrieved passages enough to answer?
async function grade(s: S) {
  if (!s.sources.length) return { sufficient: false };
  const res = await (await getLLM()).invoke(
    `Question: ${s.question}\n\nPassages:\n${formatContext(s.sources)}\n\n` +
      `Can the question be answered using only these passages? Reply with YES or NO.`
  );
  return { sufficient: String(res.content).trim().toUpperCase().startsWith("YES") };
}

// 3. rewrite the search query and try again
async function rewrite(s: S) {
  const res = await (await getLLM()).invoke(
    `Rewrite this question as a better search query for a document search. ` +
      `Return only the query.\n\nQuestion: ${s.question}`
  );
  return { query: String(res.content).trim(), retries: s.retries + 1 };
}

// 4. answer with citations, or admit the documents don't cover it
async function generate(s: S) {
  const res = await (await getLLM()).invoke(
    `Answer the question using ONLY the passages below. Cite sources inline like [1], [2]. ` +
      `If the passages don't contain the answer, say the documents don't cover it.\n\n` +
      `Passages:\n${formatContext(s.sources ?? [])}\n\nQuestion: ${s.question}`
  );
  return { answer: String(res.content) };
}

const afterGrade = (s: S) => (s.sufficient || s.retries >= 2 ? "generate" : "rewrite");

export const graph = new StateGraph(State)
  .addNode("retrieve", retrieve)
  .addNode("grade", grade)
  .addNode("rewrite", rewrite)
  .addNode("generate", generate)
  .addEdge(START, "retrieve")
  .addEdge("retrieve", "grade")
  .addConditionalEdges("grade", afterGrade, ["generate", "rewrite"])
  .addEdge("rewrite", "retrieve")
  .addEdge("generate", END)
  .compile();
