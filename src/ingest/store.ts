// ─────────────────────────────────────────────
// Vector store
//
// Saves chunks + their embeddings to Postgres.
// Prisma doesn't support the vector type natively,
// so we use $executeRaw for the INSERT and let
// Prisma handle everything else.
// ─────────────────────────────────────────────

import { prisma } from '../lib/prisma'
import type { TextChunk } from '../types'

export async function storeChunks(
  documentId: string,
  chunks:     TextChunk[],
  embeddings: number[][],
): Promise<void> {
  if (chunks.length !== embeddings.length) {
    throw new Error('chunks and embeddings arrays must be the same length')
  }

  // Insert in a transaction — all chunks land or none do
  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < chunks.length; i++) {
      const chunk     = chunks[i]
      const embedding = embeddings[i]

      // Format the vector as a Postgres literal: '[0.1,0.2,...]'
      const vectorLiteral = `[${embedding.join(',')}]`

      await tx.$executeRaw`
        INSERT INTO chunks (id, "documentId", content, embedding, "pageNumber", "chunkIndex", "createdAt")
        VALUES (
          gen_random_uuid(),
          ${documentId},
          ${chunk.content},
          ${vectorLiteral}::vector,
          ${chunk.pageNumber},
          ${chunk.chunkIndex},
          NOW()
        )
      `
    }

    // Update the chunk count on the parent document
    await tx.document.update({
      where: { id: documentId },
      data:  { totalChunks: chunks.length },
    })
  })

  console.log(`[store] saved ${chunks.length} chunks for document ${documentId}`)
}