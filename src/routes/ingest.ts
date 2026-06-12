// ─────────────────────────────────────────────
// POST /ingest
//
// Accepts a PDF upload, runs the ingest pipeline,
// returns the document ID and chunk count.
//
// curl example:
//   curl -X POST http://localhost:3000/ingest \
//     -F "file=@/path/to/document.pdf"
// ─────────────────────────────────────────────

import { Router, Request, Response, NextFunction } from 'express'
import multer from 'multer'
import { ingestPDF } from '../ingest/pipeline'

const router  = Router()

// Store upload in memory — we pass the buffer straight
// to the pipeline, no disk I/O needed
const upload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 20 * 1024 * 1024 },  // 20 MB cap
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true)
    } else {
      cb(new Error('Only PDF files are accepted'))
    }
  },
})

router.post(
  '/',
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'No file uploaded. Use field name "file".' })
        return
      }

      const result = await ingestPDF(req.file.buffer, req.file.originalname)

      res.status(201).json({
        message:     'Document ingested successfully',
        documentId:  result.documentId,
        filename:    result.filename,
        totalChunks: result.totalChunks,
      })
    } catch (err) {
      next(err)
    }
  }
)

// GET /ingest — list all ingested documents
router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { prisma } = await import('../lib/prisma')
    const docs = await prisma.document.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id:          true,
        filename:    true,
        totalChunks: true,
        createdAt:   true,
      },
    })
    res.json(docs)
  } catch (err) {
    next(err)
  }
})

export default router