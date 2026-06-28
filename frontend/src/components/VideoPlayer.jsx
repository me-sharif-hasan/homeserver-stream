import { useEffect, useRef } from 'react'
import Hls from 'hls.js'

function formatSpeed(bps) {
  if (!bps) return ''
  if (bps >= 1024 * 1024) return `${(bps / 1024 / 1024).toFixed(1)} MB/s`
  if (bps >= 1024) return `${(bps / 1024).toFixed(0)} KB/s`
  return `${bps} B/s`
}

const STATUS_LABELS = {
  connecting: 'Connecting to peers',
  downloading: 'Downloading',
  transcoding: 'Processing video',
  buffering: 'Buffering',
  ready: 'Starting playback',
  error: 'Error',
}

export default function VideoPlayer({ hlsUrl, status, progress, peers, downloadSpeed, message, error, onClose }) {
  const videoRef = useRef(null)
  const hlsRef = useRef(null)
  const overlayRef = useRef(null)

  useEffect(() => {
    if (!hlsUrl || !videoRef.current) return

    if (Hls.isSupported()) {
      const hls = new Hls({ lowLatencyMode: false, backBufferLength: 90 })
      hls.loadSource(hlsUrl)
      hls.attachMedia(videoRef.current)
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        videoRef.current?.play().catch(() => {})
      })
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) hls.destroy()
      })
      hlsRef.current = hls
    } else if (videoRef.current.canPlayType('application/vnd.apple.mpegurl')) {
      // Safari native HLS
      videoRef.current.src = hlsUrl
      videoRef.current.play().catch(() => {})
    }

    return () => {
      hlsRef.current?.destroy()
      hlsRef.current = null
    }
  }, [hlsUrl])

  // Close on Escape
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [onClose])

  const isLoading = !hlsUrl && !error
  const step = status ? STATUS_LABELS[status] : 'Loading'

  return (
    <div
      className="player-overlay"
      ref={overlayRef}
      onClick={e => { if (e.target === overlayRef.current) onClose() }}
      role="dialog"
      aria-modal="true"
      aria-label="Video player"
    >
      <div className="player-container">
        <button className="player-close" onClick={onClose} aria-label="Close player">✕</button>

        {isLoading && (
          <div className="player-loading">
            {/* Animated film reel while waiting */}
            <div className="player-spinner-ring">
              <div className="player-spinner-arc" />
            </div>

            <p className="player-step">{step}</p>

            {message && status !== 'downloading' && (
              <p className="player-message">{message}</p>
            )}

            {status === 'downloading' && (
              <div className="player-download">
                <div className="player-progress-track">
                  <div
                    className="player-progress-fill"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="player-stats">
                  <span>{progress}%</span>
                  {peers > 0 && <span>{peers} peers</span>}
                  {downloadSpeed > 0 && <span>{formatSpeed(downloadSpeed)}</span>}
                </div>
                <p className="player-message">
                  Buffering enough data to begin transcoding…
                </p>
              </div>
            )}

            {(status === 'transcoding' || status === 'buffering') && (
              <>
                <div className="player-wave">
                  {Array.from({ length: 6 }, (_, i) => (
                    <div key={i} className="player-wave-bar" style={{ animationDelay: `${i * 0.12}s` }} />
                  ))}
                </div>

                {/* Show live download stats while FFmpeg is still waiting for pieces */}
                {(downloadSpeed > 0 || peers > 0) && (
                  <div className="player-transcode-stats">
                    {progress > 0 && (
                      <div className="player-progress-track">
                        <div className="player-progress-fill" style={{ width: `${progress}%` }} />
                      </div>
                    )}
                    <div className="player-stats">
                      {progress > 0 && <span>{progress}%</span>}
                      {peers > 0 && <span>{peers} peers</span>}
                      {downloadSpeed > 0 && <span>{formatSpeed(downloadSpeed)}</span>}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {error && (
          <div className="player-error">
            <span className="player-error-icon">⚠</span>
            <p className="player-error-title">Stream Failed</p>
            <p className="player-error-msg">{error}</p>
            <button className="btn btn-secondary" onClick={onClose}>Close</button>
          </div>
        )}

        <video
          ref={videoRef}
          className="player-video"
          style={{ opacity: hlsUrl ? 1 : 0, pointerEvents: hlsUrl ? 'auto' : 'none' }}
          controls
          playsInline
        />
      </div>
    </div>
  )
}
