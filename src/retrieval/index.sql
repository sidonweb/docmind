-- ─────────────────────────────────────────────
-- pgvector HNSW index
--
-- Run this once after your first ingest if you
-- expect more than ~10k chunks. Without an index,
-- pgvector does a full sequential scan — fine for
-- small datasets, slow at scale.
--
-- HNSW (Hierarchical Navigable Small World) is
-- an approximate nearest-neighbour index. It trades
-- a tiny amount of recall for 10-100x faster queries.
--
-- m        = max connections per node (default 16)
-- ef_construction = build quality (higher = better
--                   recall, slower to build, default 64)
--
-- Run with:
--   docker compose exec postgres psql -U rag_user -d rag_db -f /path/to/index.sql
-- ─────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS chunks_embedding_hnsw
ON chunks
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);