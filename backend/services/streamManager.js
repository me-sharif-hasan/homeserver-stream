import WebTorrent from 'webtorrent'
import { spawn } from 'child_process'
import { mkdirSync, existsSync, readFileSync, rmSync, readdirSync, createReadStream } from 'fs'
import { join } from 'path'
import { v4 as uuidv4 } from 'uuid'

const client = new WebTorrent({
  maxConns: 20,
  dht: true,
  lsd: true,
  webSeeds: true,
})

function parseTrackers(magnetUrl) {
  const qs = magnetUrl.slice(magnetUrl.indexOf('?') + 1)
  return new URLSearchParams(qs).getAll('tr')
}

function extractInfoHash(magnetUrl) {
  const m = magnetUrl.match(/xt=urn:btih:([a-fA-F0-9]{40}|[a-zA-Z2-7]{32})/i)
  return m ? m[1].toLowerCase() : null
}

const STREAMS_BASE = '/tmp/streams'
// How long to keep a stream alive after the last viewer disconnects
const IDLE_TTL_MS = 30 * 1000   // 30 seconds

// Wipe leftover files from a previous run (crash or restart loses in-memory state,
// so the normal destroy() path never fires for those streams).
// Delete contents rather than the directory itself — rmSync on a Docker volume
// mount point can't remove the dir but does clean the files.
mkdirSync(STREAMS_BASE, { recursive: true })
try {
  for (const entry of readdirSync(STREAMS_BASE)) {
    rmSync(join(STREAMS_BASE, entry), { recursive: true, force: true })
  }
} catch {}

class StreamManager {
  constructor() {
    this.streams = new Map()          // streamId → stream
    this.hashIndex = new Map()        // infoHash → streamId  (dedup)
  }

  // Returns an existing streamId if the same torrent is already active,
  // otherwise creates a new one.
  create(magnetUrl) {
    const infoHash = extractInfoHash(magnetUrl)

    if (infoHash && this.hashIndex.has(infoHash)) {
      const existing = this.streams.get(this.hashIndex.get(infoHash))
      if (existing) {
        console.log(`[dedup] reusing stream ${existing.id.slice(0,8)} for hash ${infoHash.slice(0,8)}`)
        this._cancelIdleCleanup(existing)
        return existing.id
      }
    }

    const streamId = uuidv4()
    const hlsDir = join(STREAMS_BASE, streamId)
    mkdirSync(hlsDir, { recursive: true })

    const stream = {
      id: streamId,
      infoHash,
      status: 'connecting',
      progress: 0,
      peers: 0,
      downloadSpeed: 0,
      hlsDir,
      mainFile: null,
      fileSize: 0,
      torrent: null,
      ffmpegProcess: null,
      subscribers: new Set(),
      error: null,
      idleTimer: null,
    }

    this.streams.set(streamId, stream)
    if (infoHash) this.hashIndex.set(infoHash, streamId)

    this._startTorrent(stream, magnetUrl)
    return streamId
  }

  _startTorrent(stream, magnetUrl) {
    this._notify(stream.id, { status: 'connecting', message: 'Connecting to peers...' })

    const torrentDir = join(stream.hlsDir, 'torrent')
    mkdirSync(torrentDir, { recursive: true })

    const trackers = parseTrackers(magnetUrl)

    // client.add() callback IS the 'ready' event — registering torrent.on('ready')
    // inside it would always miss since it already fired. FFmpeg starts here directly.
    client.add(magnetUrl, { path: torrentDir, announce: trackers }, (torrent) => {
      stream.torrent = torrent

      console.log(`[${stream.id.slice(0,8)}] ready — trackers: ${torrent.announce.length}, files: ${torrent.files.length}`)

      // Select only the largest file (the video); deselect everything else
      const mainFile = torrent.files.reduce((a, b) => a.length > b.length ? a : b)
      torrent.files.forEach(f => f.deselect())
      mainFile.select()

      stream.mainFile = mainFile
      stream.fileSize = mainFile.length

      stream.status = 'transcoding'
      this._notify(stream.id, { status: 'transcoding', message: 'Processing video...' })

      const port = process.env.PORT || 3001
      const videoUrl = `http://localhost:${port}/api/stream/${stream.id}/video`
      this._startFFmpeg(stream, videoUrl)

      torrent.on('download', () => {
        stream.progress = Math.round(torrent.progress * 100)
        stream.peers = torrent.numPeers
        stream.downloadSpeed = torrent.downloadSpeed
        this._notify(stream.id, {
          status: stream.status,
          progress: stream.progress,
          peers: stream.peers,
          downloadSpeed: stream.downloadSpeed,
        })
      })

      torrent.on('error', (err) => {
        stream.status = 'error'
        stream.error = err.message
        this._notify(stream.id, { status: 'error', message: `Torrent error: ${err.message}` })
      })
    })

    client.once('error', (err) => {
      if (stream.status !== 'error') {
        stream.status = 'error'
        stream.error = err.message
        this._notify(stream.id, { status: 'error', message: err.message })
      }
    })
  }

  _startFFmpeg(stream, videoUrl) {
    const args = [
      '-reconnect', '1',
      '-reconnect_streamed', '1',
      '-reconnect_delay_max', '30',
      '-analyzeduration', '10M',
      '-probesize', '50M',
      '-i', videoUrl,
      '-map', '0:v:0',
      '-map', '0:a:0?',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23',
      '-c:a', 'aac', '-b:a', '128k', '-ac', '2',
      '-hls_time', '4',
      '-hls_list_size', '0',
      '-hls_flags', 'independent_segments',
      '-hls_segment_type', 'mpegts',
      '-hls_segment_filename', 'seg_%05d.ts',
      '-f', 'hls',
      'index.m3u8',
    ]

    const ffmpeg = spawn('ffmpeg', args, {
      cwd: stream.hlsDir,
      stdio: ['ignore', 'ignore', 'pipe'],
    })

    stream.ffmpegProcess = ffmpeg

    let ready = false
    const playlistPath = join(stream.hlsDir, 'index.m3u8')

    const checkInterval = setInterval(() => {
      if (ready) { clearInterval(checkInterval); return }
      if (existsSync(playlistPath)) {
        try {
          const content = readFileSync(playlistPath, 'utf8')
          if ((content.match(/\.ts\b/g) || []).length >= 2) {
            ready = true
            stream.status = 'ready'
            clearInterval(checkInterval)
            this._notify(stream.id, {
              status: 'ready',
              hlsUrl: `/api/stream/${stream.id}/hls/index.m3u8`,
            })
          }
        } catch {}
      }
    }, 500)

    ffmpeg.stderr.on('data', (chunk) => process.stderr.write(chunk))

    ffmpeg.on('close', (code) => {
      clearInterval(checkInterval)
      if (!ready && code !== 0) {
        stream.status = 'error'
        this._notify(stream.id, { status: 'error', message: `FFmpeg exited with code ${code}` })
      }
    })

    ffmpeg.on('error', (err) => {
      clearInterval(checkInterval)
      stream.status = 'error'
      this._notify(stream.id, { status: 'error', message: `FFmpeg error: ${err.message}` })
    })
  }

  serveVideo(streamId, req, res) {
    const stream = this.streams.get(streamId)
    if (!stream || !stream.mainFile) { res.status(404).end(); return }

    const file = stream.mainFile
    const fileSize = file.length
    const range = req.headers.range

    let start = 0
    let end = fileSize - 1

    if (range) {
      const [rawStart, rawEnd] = range.replace(/bytes=/, '').split('-')
      start = parseInt(rawStart, 10)
      end = rawEnd ? parseInt(rawEnd, 10) : fileSize - 1
    }

    const fileStream = file.createReadStream({ start, end })

    // When FFmpeg closes its connection (range satisfied, reconnect, cancel),
    // destroy the source stream so WebTorrent stops downloading unneeded pieces.
    // Without this, streamx throws "Writable stream closed prematurely" as an
    // unhandled error that crashes the entire Node process.
    res.on('close', () => { try { fileStream.destroy() } catch {} })

    // Catch any remaining streamx pipe errors so they don't become uncaught exceptions
    fileStream.on('error', (err) => {
      if (!err.message.includes('premature')) {
        console.error(`[video:${streamId.slice(0,8)}]`, err.message)
      }
    })

    if (range) {
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': 'video/mp4',
      })
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Accept-Ranges': 'bytes',
        'Content-Type': 'video/mp4',
      })
    }

    fileStream.pipe(res)
  }

  serveHLS(streamId, filename, res) {
    const stream = this.streams.get(streamId)
    if (!stream) { res.status(404).end(); return }

    const filePath = join(stream.hlsDir, filename)
    if (!existsSync(filePath)) { res.status(404).end(); return }

    const isPlaylist = filename.endsWith('.m3u8')
    res.setHeader('Content-Type', isPlaylist ? 'application/vnd.apple.mpegurl' : 'video/mp2t')
    res.setHeader('Cache-Control', isPlaylist ? 'no-cache' : 'max-age=3600')
    createReadStream(filePath).pipe(res)
  }

  subscribe(streamId, res) {
    const stream = this.streams.get(streamId)
    if (!stream) return null
    this._cancelIdleCleanup(stream)
    stream.subscribers.add(res)
    return stream
  }

  unsubscribe(streamId, res) {
    const stream = this.streams.get(streamId)
    if (!stream) return
    stream.subscribers.delete(res)

    // Last viewer left — keep the stream alive for IDLE_TTL_MS so a reconnect
    // (page refresh, network blip) or a second user gets instant resumption.
    // After the TTL, destroy everything.
    if (stream.subscribers.size === 0) {
      console.log(`[${stream.id.slice(0,8)}] no subscribers — idle cleanup in ${IDLE_TTL_MS / 1000}s`)
      stream.idleTimer = setTimeout(() => {
        console.log(`[${stream.id.slice(0,8)}] idle TTL expired — destroying`)
        this.destroy(streamId)
      }, IDLE_TTL_MS)
    }
  }

  _cancelIdleCleanup(stream) {
    if (stream.idleTimer) {
      clearTimeout(stream.idleTimer)
      stream.idleTimer = null
    }
  }

  _notify(streamId, data) {
    const stream = this.streams.get(streamId)
    if (!stream) return
    if (data.status) stream.status = data.status

    const msg = `data: ${JSON.stringify(data)}\n\n`
    for (const res of stream.subscribers) {
      try { res.write(msg) } catch {
        // Write failed — socket is dead. Trigger proper unsubscribe so the
        // idle timer starts (just deleting from the Set skips that).
        stream.subscribers.delete(res)
        this.unsubscribe(streamId, res)
      }
    }
  }

  get(streamId) {
    return this.streams.get(streamId)
  }

  destroy(streamId) {
    const stream = this.streams.get(streamId)
    if (!stream) return

    this._cancelIdleCleanup(stream)

    try { stream.ffmpegProcess?.kill('SIGTERM') } catch {}
    try {
      if (stream.torrent) client.remove(stream.torrent.infoHash, { destroyStore: true })
    } catch {}
    try { rmSync(stream.hlsDir, { recursive: true, force: true }) } catch {}

    if (stream.infoHash) this.hashIndex.delete(stream.infoHash)
    this.streams.delete(streamId)
  }
}

export default new StreamManager()
