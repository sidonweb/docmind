// ─────────────────────────────────────────────
// POST /retrieve
//
// Exposes retrieval as a standalone endpoint.
// Useful for debugging and the eval layer (Module 6).
//
// Body: { question: string, topK?: number, documentId?: string }
// ─────────────────────────────────────────────

import { Router, Request, Response, NextFunction } from 'express'
import { retrieveChunks } from '../retrieval/search'

const router = Router()

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { question, topK = 5, documentId = null } = req.body

    if (!question || typeof question !== 'string') {
      res.status(400).json({ error: 'question is required' })
      return
    }

    const chunks = await retrieveChunks(question, topK, documentId)

    res.json({
      question,
      totalResults: chunks.length,
      chunks: chunks.map(c => ({
        chunkId:    c.chunkId,
        filename:   c.filename,
        pageNumber: c.pageNumber,
        similarity: c.similarity,
        content:    c.content,
      })),
    })
  } catch (err) {
    next(err)
  }
})

export default router