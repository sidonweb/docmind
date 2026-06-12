// ─────────────────────────────────────────────
// POST /ask
//
// Two modes depending on Accept header:
//   text/event-stream → Server-Sent Events (streaming)
//   application/json  → full JSON response
//
// Body: {
//   question:    string
//   documentId?: string   (null = all docs)
//   topK?:       number   (default 5)
//   history?:    Array<{ role, content }>
// }
//
// Streaming example (curl):
//   curl -X POST http://localhost:3000/ask \
//     -H "Content-Type: application/json" \
//     -H "Accept: text/event-stream" \
//     -d '{"question":"what is this document about?"}'
// ─────────────────────────────────────────────

import { Router, Request, Response, NextFunction } from 'express'
import { ask, askStream } from '../generation/generate'

const router = Router()

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      question,
      documentId = null,
      topK       = 5,
      history    = [],
    } = req.body

    if (!question || typeof question !== 'string') {
      res.status(400).json({ error: 'question is required' })
      return
    }

    const opts = { question, documentId, topK, history }
    const wantsStream = req.headers.accept?.includes('text/event-stream')

    // ── Streaming response ──────────────────────
    if (wantsStream) {
      res.setHeader('Content-Type',  'text/event-stream')
      res.setHeader('Cache-Control', 'no-cache')
      res.setHeader('Connection',    'keep-alive')
      res.flushHeaders()

      const stream = askStream(opts)
      let result: Awaited<ReturnType<typeof ask>> | null = null

      // Yield text deltas as SSE events
      for await (const delta of stream) {
        res.write(`data: ${JSON.stringify({ type: 'delta', text: delta })}\n\n`)
      }

      // The generator's return value holds the final result
      // We get it via .return() after the loop exhausts
      const done = await stream.return!(undefined as any)
      if (done.done) result = done.value as any

      // Send sources after the full answer
      if (result) {
        res.write(`data: ${JSON.stringify({ type: 'sources', sources: result.sources })}\n\n`)
      }

      res.write('data: [DONE]\n\n')
      res.end()
      return
    }

    // ── Non-streaming JSON response ─────────────
    const result = await ask(opts)
    res.json(result)

  } catch (err) {
    next(err)
  }
})

export default router