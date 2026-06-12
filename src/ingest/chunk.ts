// ─────────────────────────────────────────────
// Text chunker
//
// Strategy: fixed token window with overlap.
//   - chunkSize:    500 tokens  (~375 words)
//   - chunkOverlap: 50 tokens   (~37 words)
//
// Why overlap?
//   A sentence that straddles a chunk boundary would
//   otherwise be split in half, losing context on both
//   sides. Overlap copies the tail of one chunk into
//   the head of the next so no sentence is orphaned.
//
// We approximate tokens as words (1 word ≈ 1.3 tokens).
// Good enough for chunking — we're not billing by token here.
// ─────────────────────────────────────────────

import type { TextChunk } from '../types'

const CHUNK_SIZE    = 200   // approx tokens
const CHUNK_OVERLAP = 50    // approx tokens

function approxTokenCount(text: string): number {
  // rough approximation: split on whitespace
  return text.split(/\s+/).filter(Boolean).length
}

export function chunkText(
  text: string,
  chunkSize    = CHUNK_SIZE,
  chunkOverlap = CHUNK_OVERLAP,
): TextChunk[] {
  // Split into sentences first — we never want to cut mid-sentence
  const sentences = text
    .split(/(?<=[.?!])\s+/)
    .map(s => s.trim())
    .filter(Boolean)

  const chunks: TextChunk[] = []
  let current:    string[]  = []
  let currentLen: number    = 0
  let chunkIndex: number    = 0

  for (const sentence of sentences) {
    const sentenceLen = approxTokenCount(sentence)

    // If adding this sentence would overflow, flush the current chunk
    if (currentLen + sentenceLen > chunkSize && current.length > 0) {
      chunks.push({
        content:    current.join(' '),
        chunkIndex: chunkIndex++,
        pageNumber: null,   // pdf-parse doesn't give per-sentence page nums
      })

      // Keep the last N tokens worth of sentences as overlap
      const overlap: string[] = []
      let overlapLen = 0
      for (let i = current.length - 1; i >= 0; i--) {
        const len = approxTokenCount(current[i])
        if (overlapLen + len > chunkOverlap) break
        overlap.unshift(current[i])
        overlapLen += len
      }

      current    = overlap
      currentLen = overlapLen
    }

    current.push(sentence)
    currentLen += sentenceLen
  }

  // Flush the final chunk
  if (current.length > 0) {
    chunks.push({
      content:    current.join(' '),
      chunkIndex: chunkIndex,
      pageNumber: null,
    })
  }

  return chunks
}