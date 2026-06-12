// ─────────────────────────────────────────────
// Answer generator
//
// Full RAG query pipeline:
//   1. Retrieve top-K chunks for the question
//   2. Build prompt with numbered sources
//   3. Stream response from GPT-4o-mini
//   4. Parse citation indices from the answer
//   5. Return answer + cited source chunks
// ─────────────────────────────────────────────

import { openai, CHAT_MODEL }   from '../lib/openai'
import { retrieveChunks }       from '../retrieval/search'
import { SYSTEM_PROMPT, buildUserMessage, parseCitations } from './prompt'
import type { RetrievedChunk }  from '../retrieval/search'

export interface AskOptions {
  question:   string
  documentId: string | null  // null = all docs
  topK:       number
  history:    ConversationTurn[]
}

export interface ConversationTurn {
  role:    'user' | 'assistant'
  content: string
}

export interface AskResult {
  answer:   string
  sources:  CitedSource[]
  chunks:   RetrievedChunk[]  // all retrieved, not just cited
}

export interface CitedSource {
  index:      number   // [1], [2] as seen in the answer
  chunkId:    string
  filename:   string
  pageNumber: number | null
  excerpt:    string   // first 200 chars of the chunk
}

// ── Non-streaming version (simpler, good for eval) ──
export async function ask(opts: AskOptions): Promise<AskResult> {
  const { question, documentId, topK, history } = opts

  // 1. Retrieve
  const chunks = await retrieveChunks(question, topK, documentId)

  if (chunks.length === 0) {
    return {
      answer:  "I don't know based on the provided document.",
      sources: [],
      chunks:  [],
    }
  }

  // 2. Build messages — include conversation history for follow-ups
  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system',  content: SYSTEM_PROMPT },
    ...history.map(t => ({ role: t.role, content: t.content })),
    { role: 'user',    content: buildUserMessage(question, chunks) },
  ]

  // 3. Call GPT-4o-mini
  const response = await openai.chat.completions.create({
    model:       CHAT_MODEL,
    messages,
    temperature: 0.1,   // low temp = factual, consistent
    max_tokens:  1024,
  })

  const answer = response.choices[0].message.content ?? "I don't know based on the provided document."

  // 4. Parse citations and build source list
  const citedIndices = parseCitations(answer)
  const sources: CitedSource[] = citedIndices
    .filter(i => i >= 1 && i <= chunks.length)
    .map(i => {
      const chunk = chunks[i - 1]  // convert 1-based to 0-based
      return {
        index:      i,
        chunkId:    chunk.chunkId,
        filename:   chunk.filename,
        pageNumber: chunk.pageNumber,
        excerpt:    chunk.content.slice(0, 200),
      }
    })

  return { answer, sources, chunks }
}

// ── Streaming version (better UX in the UI) ──
// Yields text deltas as they arrive, resolves with
// the full result once the stream is complete.
export async function* askStream(
  opts: AskOptions,
): AsyncGenerator<string, AskResult, unknown> {
  const { question, documentId, topK, history } = opts

  const chunks = await retrieveChunks(question, topK, documentId)

  if (chunks.length === 0) {
    const msg = "I don't know based on the provided document."
    yield msg
    return { answer: msg, sources: [], chunks: [] }
  }

  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system',  content: SYSTEM_PROMPT },
    ...history.map(t => ({ role: t.role, content: t.content })),
    { role: 'user',    content: buildUserMessage(question, chunks) },
  ]

  const stream = await openai.chat.completions.create({
    model:       CHAT_MODEL,
    messages,
    temperature: 0.1,
    max_tokens:  1024,
    stream:      true,
  })

  let fullAnswer = ''

  for await (const part of stream) {
    const delta = part.choices[0]?.delta?.content ?? ''
    if (delta) {
      fullAnswer += delta
      yield delta
    }
  }

  const citedIndices = parseCitations(fullAnswer)
  const sources: CitedSource[] = citedIndices
    .filter(i => i >= 1 && i <= chunks.length)
    .map(i => {
      const chunk = chunks[i - 1]
      return {
        index:      i,
        chunkId:    chunk.chunkId,
        filename:   chunk.filename,
        pageNumber: chunk.pageNumber,
        excerpt:    chunk.content.slice(0, 200),
      }
    })

  return { answer: fullAnswer, sources, chunks }
}