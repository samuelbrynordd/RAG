// One place that decides WHICH AI provider we use.
// Change LLM_PROVIDER in .env to switch. No other code needs to change.
//
//   ollama -> free, runs on your Mac (local development)
//   google -> Gemini API (has had a free tier; check current limits)
//   openai -> OpenAI, or any OpenAI-compatible API (Groq, OpenRouter...) via LLM_BASE_URL
//
// Each provider is loaded only when chosen, so you only install the package you use.

import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { config } from "./config";

type Embedder = {
  embedQuery(text: string): Promise<number[]>;
  embedDocuments(texts: string[]): Promise<number[][]>;
};

let llmCache: BaseChatModel | undefined;
let embedCache: Embedder | undefined;

export async function getLLM(): Promise<BaseChatModel> {
  if (llmCache) return llmCache;
  const { provider, chatModel, apiKey, baseUrl } = config;

  if (provider === "ollama") {
    const { ChatOllama } = await import("@langchain/ollama");
    llmCache = new ChatOllama({ model: chatModel, temperature: 0, baseUrl });
  } else if (provider === "google") {
    const { ChatGoogleGenerativeAI } = await import("@langchain/google-genai");
    llmCache = new ChatGoogleGenerativeAI({ model: chatModel, temperature: 0, apiKey });
  } else if (provider === "openai") {
    const { ChatOpenAI } = await import("@langchain/openai");
    llmCache = new ChatOpenAI({
      model: chatModel,
      temperature: 0,
      apiKey,
      configuration: baseUrl ? { baseURL: baseUrl } : undefined,
    });
  } else {
    throw new Error(`Unknown LLM_PROVIDER "${provider}". Use ollama, google or openai.`);
  }
  return llmCache;
}

async function getEmbedder(): Promise<Embedder> {
  if (embedCache) return embedCache;
  const { provider, embeddingModel, apiKey, baseUrl } = config;

  if (provider === "ollama") {
    const { OllamaEmbeddings } = await import("@langchain/ollama");
    embedCache = new OllamaEmbeddings({ model: embeddingModel, baseUrl });
  } else if (provider === "google") {
    const { GoogleGenerativeAIEmbeddings } = await import("@langchain/google-genai");
    // gemini-embedding-001 returns 3072 numbers by default, but pgvector indexes only allow up to 2000.
    // We ask for a smaller size (EMBEDDING_DIM). embedQuery/embedDocuments below also trim as a safety net.
    embedCache = new GoogleGenerativeAIEmbeddings({
      model: embeddingModel,
      apiKey,
      outputDimensionality: config.embeddingDim,
    } as ConstructorParameters<typeof GoogleGenerativeAIEmbeddings>[0]);
  } else if (provider === "openai") {
    const { OpenAIEmbeddings } = await import("@langchain/openai");
    embedCache = new OpenAIEmbeddings({
      model: embeddingModel,
      apiKey,
      configuration: baseUrl ? { baseURL: baseUrl } : undefined,
    });
  } else {
    throw new Error(`Unknown LLM_PROVIDER "${provider}". Use ollama, google or openai.`);
  }
  return embedCache;
}

// The database column has a FIXED vector size (see db/schema.sql).
// If the model returns a different size, fail with a clear message instead of a confusing SQL error.
function checkDim(vec: number[]) {
  if (vec.length !== config.embeddingDim) {
    throw new Error(
      `Embedding size mismatch: model returned ${vec.length} numbers but the database expects ` +
        `${config.embeddingDim}. Fix EMBEDDING_DIM in .env and vector(N) in db/schema.sql, then re-create the DB.`
    );
  }
}

// Gemini embeddings can be safely shortened (they are trained for it); cosine search ignores vector length.
const fit = (vec: number[]) =>
  config.provider === "google" && vec.length > config.embeddingDim ? vec.slice(0, config.embeddingDim) : vec;

export async function embedQuery(text: string): Promise<number[]> {
  const vec = fit(await (await getEmbedder()).embedQuery(text));
  checkDim(vec);
  return vec;
}

export async function embedDocuments(texts: string[]): Promise<number[][]> {
  const vecs = (await (await getEmbedder()).embedDocuments(texts)).map(fit);
  vecs.forEach(checkDim);
  return vecs;
}
