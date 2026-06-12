import 'dotenv/config'
import express from 'express'
import ingestRouter   from './routes/ingest'
import retrieveRouter from './routes/retrieve'
import askRouter      from './routes/ask'
import rateLimit from 'express-rate-limit'

const askLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,  // 1 hour
  max: 10,                    // 10 questions per IP per hour
  message: { error: 'Too many requests. Try again later.' },
})

const ingestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,                     // 3 uploads per IP per hour
  message: { error: 'Upload limit reached. Try again later.' },
})

const app = express()
app.use(express.json())
app.use(express.static('public'))

app.use('/ingest',   ingestRouter, ingestLimiter)
app.use('/retrieve', retrieveRouter)
app.use('/ask',      askRouter, askLimiter)

app.get('/health', (_req, res) => res.json({ status: 'ok' }))

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[error]', err.message)
  res.status(500).json({ error: err.message })
})

const PORT = process.env.PORT ?? 3000
app.listen(PORT, () => console.log(`[app] http://localhost:${PORT}`))