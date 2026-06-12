// ─────────────────────────────────────────────
// Ingest pipeline — orchestrator
//
// Ties parse → chunk → embed → store together.
// This is the only function the route needs to call.
//
// Flow:
//   1. Create a Document row in Postgres
//   2. Extract text from the PDF buffer
//   3. Split into chunks
//   4. Embed all chunks (batched)
//   5. Store chunks + vectors in Postgres
// ─────────────────────────────────────────────

import { prisma }        from '../lib/prisma'
import { extractTextFromPDF } from './parse'
import { chunkText }     from './chunk'
import { embedChunks }   from './embed'
import { storeChunks }   from './store'
import type { IngestResult } from '../types'

export async function ingestPDF(
  buffer:   Buffer,
  filename: string,
): Promise<IngestResult> {
  console.log(`[ingest] starting: ${filename}`)

  // 1. Create document record (gives us an ID to attach chunks to)
  const document = await prisma.document.create({
    data: { filename, totalChunks: 0 },
  })

  try {
    // 2. Extract text
    console.log('[ingest] extracting text...')
    const text = await extractTextFromPDF(buffer)
    console.log(`[ingest] extracted ${text.length} characters`)

    // 3. Chunk
    console.log('[ingest] chunking...')
    const chunks = chunkText(text)
    console.log(`[ingest] created ${chunks.length} chunks`)

    // 4. Embed
    console.log('[ingest] embedding...')
    const embeddings = await embedChunks(chunks.map(c => c.content))

    // 5. Store
    console.log('[ingest] storing...')
    await storeChunks(document.id, chunks, embeddings)

    console.log(`[ingest] ✓ complete: ${filename} → ${chunks.length} chunks`)

    return {
      documentId:  document.id,
      filename:    document.filename,
      totalChunks: chunks.length,
    }
  } catch (err) {
    // Clean up the document row if anything failed
    // so we don't leave orphaned documents in the DB
    await prisma.document.delete({ where: { id: document.id } }).catch(() => {})
    throw err
  }
}