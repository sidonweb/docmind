# DocMind

A document Q&A system built on Retrieval-Augmented Generation (RAG). Upload a PDF, ask questions about it in natural language, and get answers grounded in the document.

**Live demo:** [add your Railway URL here]
**Video walkthrough:** [sidonweb.com/work](https://sidonweb.com/work)

---

## Why this exists

Large language models perform well when all relevant information can be provided directly in the prompt. However, as document collections grow, sending entire documents with every query becomes expensive, slow, and eventually exceeds context window limits.

Retrieval-Augmented Generation (RAG) addresses this by retrieving only the most relevant pieces of information at query time and supplying them to the model as context. This allows the system to answer questions over large document collections while keeping latency and token usage manageable.

This project implements that pipeline end-to-end, with a focus on two things many tutorials skip:

1. **Verifiability** — every answer cites the exact chunk it came from, making it easy to inspect the underlying evidence.
2. **Evaluation** — a Precision@3 scoring script that measures whether retrieval actually finds relevant information rather than relying on subjective demo results.

---

## Screenshots

| Upload & Documents | Chat with Citations |
|---|---|
| ![Upload interface](./docs/screenshots/upload.png) | ![Chat with citations](./docs/screenshots/chat.png) |

| Source Drawer | Evaluation Output |
|---|---|
| ![Source chunk drawer](./docs/screenshots/sources.png) | ![Eval script output](./docs/screenshots/eval.png) |

> Screenshots live in `docs/screenshots/` — replace the placeholders with your own captures before pushing.

---

## Architecture

```
INGEST (runs once per document)
PDF upload -> extract text -> chunk (500 tokens, 50 overlap)
           -> embed (OpenAI text-embedding-3-small)
           -> store in pgvector

QUERY (runs on every question)
question -> embed -> cosine similarity search (top 5 chunks)
         -> build prompt with numbered sources
         -> GPT-4o-mini (streamed)
         -> parse citations -> map back to source chunks
```

Both pipelines share a single PostgreSQL database with the `pgvector` extension — no separate vector database needed.

---

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Runtime | Node.js + TypeScript | Type safety across ingest/retrieval/generation |
| Vector store | PostgreSQL + pgvector | One database for relational + vector data |
| Embeddings | OpenAI text-embedding-3-small | 1536 dims, cheap, strong quality |
| Generation | OpenAI gpt-4o-mini, streamed | Fast, cheap, good instruction-following |
| ORM | Prisma | Type-safe queries; raw SQL only for vector ops |
| PDF parsing | pdf-parse | Simple, no external service |
| Containerization | Docker Compose | One-command local setup |

---

## Key implementation details

**Chunking with overlap** — Text is split on sentence boundaries into ~500-token chunks with a 50-token overlap, so a sentence near a chunk boundary doesn't lose context on either side. (`src/ingest/chunk.ts`)

**Same embedding model at ingest and query time** — A single constant (`EMBEDDING_MODEL`) is used everywhere. Mismatched models would put vectors in different spaces, silently breaking similarity search. (`src/lib/openai.ts`)

**Cosine similarity via pgvector** — Retrieval uses Postgres's native `<=>` operator directly through `$queryRaw`, since Prisma doesn't support the `vector` type natively. (`src/retrieval/search.ts`)

**Streaming generation with citation parsing** — Answers stream token-by-token via Server-Sent Events. Once complete, `[1]`, `[2]` style citations are parsed out of the response and mapped back to the actual retrieved chunks. (`src/generation/generate.ts`)

**Precision@3 evaluation** — A standalone script runs a set of test questions against a document and checks whether the expected answer appears in the top-3 retrieved chunks, plus tracks citation rate. (`src/eval/run.ts`)

**Abuse protection for public deployment** — Per-IP rate limiting on `/ask` and `/ingest`, a hard cap on chunks per document (200, ~100 pages), and a configurable demo mode that disables uploads on the live deploy.

---

## Running locally

### Option 1 — Docker Compose (fastest, runs everything)

```bash
echo "OPENAI_API_KEY=sk-..." > .env
docker compose up -d --build
```

Open `http://localhost:3000`. This builds the app image and starts it alongside Postgres + pgvector — one command, nothing else to install.

### Option 2 — Local dev (hot reload)

```bash
# 1. Clone and install
git clone <your-repo-url>
cd docmind
npm install

# 2. Environment
cp .env.example .env
# add your OPENAI_API_KEY

# 3. Start Postgres with pgvector
docker compose up -d postgres

# 4. Run migrations
npx prisma migrate dev

# 5. Start the server
npm run dev
```

Open `http://localhost:3000`.

---

## Running the evaluation

```bash
# 1. Ingest a document via the UI or:
curl -X POST http://localhost:3000/ingest -F "file=@your.pdf"

# 2. Edit src/eval/cases.ts with questions specific to your document

# 3. Run
npm run eval <documentId>
```

Outputs Precision@3, average similarity score, and citation rate across all test cases.

---

## API reference

| Method | Route | Description |
|---|---|---|
| POST | /ingest | Upload a PDF (multipart, field name `file`) |
| GET | /ingest | List all ingested documents |
| POST | /retrieve | Run similarity search only (debugging) |
| POST | /ask | Ask a question. Set `Accept: text/event-stream` for streaming |
| GET | /health | Health check |

---

## What I'd do differently with more time

- Add reranking (e.g. a cross-encoder) after initial retrieval for higher precision on larger documents
- Support multi-document queries with source attribution per document
- Add an HNSW index automatically once a document exceeds a chunk threshold
- Persist conversation history server-side instead of client-side

---

## Related project

[Votecast](https://github.com/sidonweb/Votecast) — a real-time polling system using Kafka, Zookeeper, and WebSockets, built to explore fault-tolerant event-driven architecture.
