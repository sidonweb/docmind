import type { RetrievedChunk } from '../retrieval/search'

export const SYSTEM_PROMPT = `\
You are a document assistant. Answer the user's question using ONLY the sources provided below.

Rules:
- Cite every claim with its source number like [1] or [2].
- If the answer is not found in the sources, reply with exactly: "I don't know based on the provided document."
- Do not use prior knowledge. Do not make things up.
- Be concise. Prefer short answers with citations over long answers without.`

export function buildUserMessage(
  question: string,
  chunks:   RetrievedChunk[],
): string {
  const sources = chunks
    .map((c, i) =>
      `[${i + 1}] (${c.filename}${c.pageNumber ? `, page ${c.pageNumber}` : ''}):\n${c.content}`
    )
    .join('\n\n')

  return `Sources:\n\n${sources}\n\nQuestion: ${question}`
}

// Parse [1], [2] etc. from the model's response
// Returns a sorted unique array of 1-based indices
export function parseCitations(text: string): number[] {
  const matches = text.matchAll(/\[(\d+)\]/g)
  const indices = [...matches].map(m => parseInt(m[1]))
  return [...new Set(indices)].sort((a, b) => a - b)
}