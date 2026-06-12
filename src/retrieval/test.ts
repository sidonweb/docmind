// ─────────────────────────────────────────────
// Retrieval smoke test
//
// Run BEFORE wiring the LLM — verify that
// similarity search works correctly on its own.
//
// Usage:
//   npx ts-node src/retrieval/test.ts "<your question>" [documentId]
//
// Example:
//   npx ts-node src/retrieval/test.ts "how does Kafka handle failures?"
// ─────────────────────────────────────────────

import 'dotenv/config'
import { retrieveChunks } from './search'
import { prisma } from '../lib/prisma'

async function main() {
  const question = process.argv[2]
  const documentId = process.argv[3] ?? null

  if (!question) {
    console.error('Usage: npx ts-node src/retrieval/test.ts "<question>" [documentId]')
    process.exit(1)
  }

  // If no documentId given, show available docs
  if (!documentId) {
    const docs = await prisma.document.findMany({
      select: { id: true, filename: true, totalChunks: true },
    })
    console.log('\nAvailable documents:')
    docs.forEach(d => console.log(`  ${d.id}  ${d.filename}  (${d.totalChunks} chunks)`))
    console.log()
  }

  console.log(`Question: "${question}"`)
  console.log(`Scope:    ${documentId ?? 'all documents'}\n`)
  console.log('Retrieving top-5 chunks...\n')

  const chunks = await retrieveChunks(question, 5, documentId)

  if (!chunks.length) {
    console.log('No chunks found. Have you ingested a document yet?')
    process.exit(0)
  }

  chunks.forEach((c, i) => {
    console.log(`── Chunk ${i + 1} ──────────────────────────────`)
    console.log(`Similarity : ${c.similarity}`)
    console.log(`Document   : ${c.filename}`)
    console.log(`Page       : ${c.pageNumber ?? 'n/a'}`)
    console.log(`Content    :\n${c.content.slice(0, 300)}${c.content.length > 300 ? '…' : ''}`)
    console.log()
  })

  // const chunk = await prisma.chunk.findFirst({
  //   where: {
  //     content: {
  //       contains: 'Or perhaps it would enhance'
  //     }
  //   }
  // })

  // const results = await retrieveChunks(chunk!.content, 5)

  // console.log(results)

  await prisma.$disconnect()
}

main().catch(err => { console.error(err); process.exit(1) })