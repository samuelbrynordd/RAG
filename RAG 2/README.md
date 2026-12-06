# AI Research & Knowledge Assistant

Upload documents, ask questions, get answers with cited sources.

**Stack:** React + TypeScript · Node.js + Express (REST API) · LangChain.js + LangGraph.js · PostgreSQL + pgvector

## Run it locally

```bash
# 1. database (from the project root)
docker compose up -d

# 2. backend
cd backend
npm install express@5 cors multer pg pdf-parse bcryptjs jsonwebtoken zod dotenv express-rate-limit \
  @langchain/core @langchain/langgraph @langchain/ollama @langchain/community @langchain/textsplitters
npm install -D typescript tsx @types/node @types/express @types/cors @types/multer \
  @types/pg @types/bcryptjs @types/jsonwebtoken
cp .env.example .env        # defaults to free local models (Ollama)
ollama pull llama3.2 && ollama pull nomic-embed-text
npm run dev                 # API on http://localhost:4000

# 3. frontend (new terminal)
cd frontend
npm install react react-dom
npm install -D vite @vitejs/plugin-react typescript @types/react @types/react-dom
cp .env.example .env
npm run dev                 # app on http://localhost:5173
```

Open http://localhost:5173, create an account, upload a PDF, wait for "Ready", and ask a question.

## Choosing the AI provider

Set `LLM_PROVIDER` in `backend/.env`: `ollama` (free, local), `google` (Gemini), or `openai`
(also works with OpenAI-compatible services via `LLM_BASE_URL`). Only the chosen provider's package
needs installing (`@langchain/ollama`, `@langchain/google-genai`, `@langchain/openai`).
If you change embedding models, update `EMBEDDING_DIM` and `vector(N)` in `db/schema.sql`,
then recreate the database (`docker compose down -v && docker compose up -d`) and re-upload documents.

## REST API

| Method | Endpoint | Description |
|---|---|---|
| POST | /api/auth/register | Create account, returns JWT |
| POST | /api/auth/login | Log in, returns JWT |
| POST | /api/documents | Upload a PDF/TXT (multipart, field `file`) |
| GET | /api/documents | List your documents + status |
| DELETE | /api/documents/:id | Delete a document |
| POST | /api/chat | Ask a question `{ question, conversationId? }` |
| GET | /api/chat/conversations | List conversations |
| GET | /api/chat/conversations/:id | Get messages with sources |

## Agent flow (LangGraph)

retrieve → grade → (rewrite query, max 2 retries) → generate answer with citations
