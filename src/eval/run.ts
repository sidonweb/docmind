// ─────────────────────────────────────────────
// Retrieval evaluation — Precision@K
//
// For each test case, check whether the expected
// keyword appears in the top-K retrieved chunks,
// then run the full generation and check citations.
//
// Usage:
//   npx ts-node src/eval/run.ts <documentId>
// ─────────────────────────────────────────────

import 'dotenv/config'
import { retrieveChunks }  from '../retrieval/search'
import { ask }             from '../generation/generate'
import { prisma }          from '../lib/prisma'
import { EVAL_CASES }      from './cases'

const TOP_K = 3

interface EvalResult {
  question:        string
  expectedKeyword: string
  hit:             boolean
  bestSimilarity:  number
  answer:          string
  cited:           boolean
}

async function runEval(documentId: string) {
  console.log('\n' + '-'.repeat(56))
  console.log(' RAG Evaluation — Precision@' + TOP_K)
  console.log(' Document: ' + documentId)
  console.log('-'.repeat(56) + '\n')

  const results: EvalResult[] = []

  for (const tc of EVAL_CASES) {
    process.stdout.write('Testing: "' + tc.question.slice(0, 48) + '..." ')

    const chunks = await retrieveChunks(tc.question, TOP_K, documentId)
    const hit = chunks.some(c =>
      c.content.toLowerCase().includes(tc.expectedKeyword.toLowerCase())
    )
    const bestSimilarity = chunks[0]?.similarity ?? 0

    const { answer, sources } = await ask({
      question: tc.question,
      documentId,
      topK: TOP_K,
      history: [],
    })

    results.push({
      question:        tc.question,
      expectedKeyword: tc.expectedKeyword,
      hit,
      bestSimilarity,
      answer,
      cited: sources.length > 0,
    })

    console.log(hit ? 'HIT' : 'MISS')
  }

  const hits         = results.filter(r => r.hit).length
  const precisionAtK = hits / results.length
  const avgSim       = results.reduce((s, r) => s + r.bestSimilarity, 0) / results.length
  const citePct      = results.filter(r => r.cited).length / results.length

  results.forEach((r, i) => {
    console.log('\n[' + (i+1) + '] ' + (r.hit ? 'HIT' : 'MISS') + ' — "' + r.question + '"')
    console.log('    keyword   : ' + r.expectedKeyword)
    console.log('    similarity: ' + r.bestSimilarity)
    console.log('    cited     : ' + (r.cited ? 'yes' : 'no'))
    console.log('    answer    : ' + r.answer.slice(0, 120) + '...')
  })

  console.log('\n' + '-'.repeat(56))
  console.log(' Precision@' + TOP_K + '   : ' + (precisionAtK * 100).toFixed(0) + '% (' + hits + '/' + results.length + ')')
  console.log(' Avg similarity : ' + avgSim.toFixed(3))
  console.log(' Citation rate  : ' + (citePct * 100).toFixed(0) + '%')
  console.log('-'.repeat(56) + '\n')

  if (precisionAtK < 0.6) {
    console.log('Precision below 60% — try reducing chunk size or increasing topK.')
  } else {
    console.log('Retrieval quality looks good.')
  }

  await prisma.$disconnect()
}

async function main() {
  const documentId = process.argv[2]
  if (!documentId) {
    const docs = await prisma.document.findMany({ select: { id: true, filename: true } })
    console.log('\nAvailable documents:')
    docs.forEach(d => console.log('  ' + d.id + '  ' + d.filename))
    console.log('\nUsage: npx ts-node src/eval/run.ts <documentId>')
    await prisma.$disconnect()
    return
  }
  await runEval(documentId)
}

main().catch(err => { console.error(err); process.exit(1) })