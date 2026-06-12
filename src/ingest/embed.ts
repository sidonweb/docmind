// ─────────────────────────────────────────────
// Embedding generator
//
// Calls OpenAI's embeddings API in batches.
// The API accepts up to 2048 inputs per request —
// we batch at 100 to stay safe and keep
// individual requests fast.
//
// Returns an array of float arrays, one per chunk,
// in the same order as the input.
// ─────────────────────────────────────────────

import { openai, EMBEDDING_MODEL } from '../lib/openai'

const BATCH_SIZE = 100

console.log('Embedding model:', EMBEDDING_MODEL)

export async function embedChunks(texts: string[]): Promise<number[][]> {
  const embeddings: number[][] = []

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE)

    console.log(
      `[embed] batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(texts.length / BATCH_SIZE)}` +
      ` (${batch.length} chunks)`
    )

    const response = await openai.embeddings.create({
      model: EMBEDDING_MODEL,
      input: batch,
    })

    // API returns embeddings in the same order as inputs
    const batchEmbeddings = response.data
      .sort((a, b) => a.index - b.index)
      .map(item => item.embedding)

    embeddings.push(...batchEmbeddings)
  }

  return embeddings
}

// Single text embed — used at query time
export async function embedText(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: EMBEDDING_MODEL,
    input: text,
  })
  return response.data[0].embedding
}