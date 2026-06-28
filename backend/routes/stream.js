import { Router } from 'express'
import streamManager from '../services/streamManager.js'

const router = Router()

// Internal: WebTorrent file bytes served to FFmpeg via range requests
router.get('/:streamId/video', (req, res) => {
  streamManager.serveVideo(req.params.streamId, req, res)
})

// Start a new stream from a magnet URL
router.post('/start', (req, res) => {
  const { magnetUrl } = req.body
  if (!magnetUrl) return res.status(400).json({ error: 'magnetUrl required' })
  try {
    const streamId = streamManager.create(magnetUrl)
    res.json({ streamId })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// SSE: real-time status updates for a stream
router.get('/:streamId/status', (req, res) => {
  const { streamId } = req.params

  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no')
  res.flushHeaders()

  const stream = streamManager.subscribe(streamId, res)
  if (!stream) {
    res.write(`data: ${JSON.stringify({ status: 'error', message: 'Stream not found' })}\n\n`)
    res.end()
    return
  }

  // Send current state immediately so client doesn't wait for next event
  const snapshot = {
    status: stream.status,
    progress: stream.progress,
    peers: stream.peers,
    downloadSpeed: stream.downloadSpeed,
    ...(stream.status === 'ready' && { hlsUrl: `/api/stream/${streamId}/hls/index.m3u8` }),
    ...(stream.error && { message: stream.error }),
  }
  res.write(`data: ${JSON.stringify(snapshot)}\n\n`)

  // Reduce TCP keepalive so the kernel detects dead connections in ~30s
  // instead of the default several minutes.
  req.socket.setKeepAlive(true, 10000)
  req.socket.setTimeout(60000)

  let cleaned = false
  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    clearInterval(ping)
    streamManager.unsubscribe(streamId, res)
    try { res.end() } catch {}
  }

  // Ping every 15 s; if the write throws the socket is dead — clean up now.
  const ping = setInterval(() => {
    try { res.write(': ping\n\n') } catch { cleanup() }
  }, 15000)

  req.on('close', cleanup)
  req.on('error', cleanup)
  res.on('error', cleanup)
  req.socket.on('close', cleanup)
  req.socket.on('error', cleanup)
})

// Serve HLS playlist and segments
router.get('/:streamId/hls/:filename', (req, res) => {
  streamManager.serveHLS(req.params.streamId, req.params.filename, res)
})

// Cleanup a stream — skips destroy if other viewers are still subscribed (dedup case)
router.delete('/:streamId', (req, res) => {
  const stream = streamManager.get(req.params.streamId)
  if (stream && stream.subscribers.size === 0) {
    streamManager.destroy(req.params.streamId)
  }
  res.json({ ok: true })
})

export default router
