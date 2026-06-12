// ─────────────────────────────────────────────
// Vector similarity search
//
// Takes a question, embeds it, runs a cosine
// similarity query against stored chunk vectors,
// returns the top-K most relevant chunks.
//
// The <=> operator is pgvector's cosine distance.
// Cosine distance = 1 - cosine similarity, so
// ORDER BY <=> ASC returns the most similar first.
// ─────────────────────────────────────────────

import { prisma }    from '../lib/prisma'
import { embedText } from '../ingest/embed'

const DEFAULT_TOP_K = 5

export interface RetrievedChunk {
  chunkId:    string
  documentId: string
  filename:   string
  content:    string
  chunkIndex: number
  pageNumber: number | null
  similarity: number   // 0-1, higher = more similar
}

export async function retrieveChunks(
  question:   string,
  topK:       number = DEFAULT_TOP_K,
  documentId: string | null = null,  // null = search across all docs
): Promise<RetrievedChunk[]> {
  // 1. Embed the question using the same model used at ingest
  const questionEmbedding = await embedText(question)
  const vectorLiteral     = `[${questionEmbedding.join(',')}]`

  // 2. Cosine similarity search via pgvector
  //    We use $queryRaw because Prisma doesn't support
  //    vector operators natively.
  //
  //    1 - (embedding <=> query) converts cosine distance
  //    back to similarity (1 = identical, 0 = unrelated)
  const rows = await prisma.$queryRaw<Array<{
    chunk_id:    string
    document_id: string
    filename:    string
    content:     string
    chunk_index: number
    page_number: number | null
    similarity:  number
  }>>`
    SELECT
      c.id                                          AS chunk_id,
      c."documentId"                                AS document_id,
      d.filename,
      c.content,
      c."chunkIndex"                                AS chunk_index,
      c."pageNumber"                                AS page_number,
      1 - (c.embedding <=> ${vectorLiteral}::vector) AS similarity
    FROM   chunks   c
    JOIN   documents d ON d.id = c."documentId"
    WHERE  (${documentId}::text IS NULL OR c."documentId" = ${documentId}::text)
    ORDER  BY c.embedding <=> ${vectorLiteral}::vector
    LIMIT  ${topK}
  `

  return rows.map(r => ({
    chunkId:    r.chunk_id,
    documentId: r.document_id,
    filename:   r.filename,
    content:    r.content,
    chunkIndex: r.chunk_index,
    pageNumber: r.page_number,
    similarity: Math.round(r.similarity * 1000) / 1000,  // round to 3dp
  }))
}