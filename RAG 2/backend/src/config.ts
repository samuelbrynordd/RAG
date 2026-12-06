import "dotenv/config";

export const config = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: process.env.DATABASE_URL!,
  jwtSecret: process.env.JWT_SECRET ?? "dev-secret",
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",

  // --- AI provider (see src/llm.ts) ---
  provider: (process.env.LLM_PROVIDER ?? "ollama").toLowerCase(),
  chatModel: process.env.CHAT_MODEL ?? "llama3.2",
  embeddingModel: process.env.EMBEDDING_MODEL ?? "nomic-embed-text",
  embeddingDim: Number(process.env.EMBEDDING_DIM ?? 768),
  apiKey: process.env.LLM_API_KEY,
  baseUrl: process.env.LLM_BASE_URL || undefined,
};
