import express from 'express'
import cors from 'cors'
import movieRoutes from './routes/movies.js'
import streamRoutes from './routes/stream.js'
import tvRoutes from './routes/tv.js'

// Prevent stream pipe errors (e.g. WebTorrent streamx closing into a closed res)
// from crashing the entire process. Log them instead.
process.on('uncaughtException', (err) => {
  console.error('[uncaughtException]', err.message)
})
process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason)
})

const app = express()
const PORT = process.env.PORT || 3001

app.use(cors())
app.use(express.json())

app.use('/api/movies', movieRoutes)
app.use('/api/stream', streamRoutes)
app.use('/api/tv', tvRoutes)

app.get('/health', (_, res) => res.json({ ok: true }))

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Backend running on port ${PORT}`)
})

export { app }
