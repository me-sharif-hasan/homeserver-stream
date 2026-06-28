import { useParams, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import Hls from 'hls.js'
import { useStreamStatus } from '../hooks/useStreamStatus'
import { getMovie } from '../services/api'

function formatSpeed(bps) {
  if (!bps) return ''
  if (bps >= 1024 * 1024) return `${(bps / 1024 / 1024).toFixed(1)} MB/s`
  if (bps >= 1024) return `${(bps / 1024).toFixed(0)} KB/s`
  return `${bps} B/s`
}

const STATUS_LABELS = {
  connecting:  'Connecting to peers...',
  downloading: 'Downloading...',
  transcoding: 'Processing video...',
  buffering:   'Buffering...',
  ready:       'Starting playback...',
}

const MPA_INFO = {
  'G':     { color: '#22c55e', desc: 'General Audiences — All ages admitted' },
  'PG':    { color: '#3b82f6', desc: 'Parental Guidance Suggested' },
  'PG-13': { color: '#f59e0b', desc: 'Parents Strongly Cautioned — May be inappropriate under 13' },
  'R':     { color: '#ef4444', desc: 'Restricted — Under 17 requires accompanying adult' },
  'NC-17': { color: '#7c3aed', desc: 'Adults Only — No one 17 and under admitted' },
}

const GENRE_HINTS = {
  horror:      { icon: '👻', text: 'Horror / Frightening scenes' },
  thriller:    { icon: '😰', text: 'Intense thriller sequences' },
  action:      { icon: '💥', text: 'Action violence' },
  crime:       { icon: '🔫', text: 'Crime & violence' },
  war:         { icon: '⚔️',  text: 'War violence' },
  romance:     { icon: '💕', text: 'Romantic content' },
  adult:       { icon: '🔞', text: 'Adult content' },
  mystery:     { icon: '🔍', text: 'Mystery & suspense' },
  western:     { icon: '🤠', text: 'Western themes' },
  animation:   { icon: '🎨', text: 'Animated' },
  family:      { icon: '👨‍👩‍👧', text: 'Family friendly' },
  documentary: { icon: '🎬', text: 'Documentary' },
}

export default function WatchPage() {
  const { streamId } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()

  const [movie, setMovie] = useState(
    state?.media?.type === 'movie' ? state.media : (state?.movie || null)
  )
  const tvMedia = state?.media?.type === 'tv' ? state.media : null
  const { status, progress, peers, downloadSpeed, hlsUrl, error } = useStreamStatus(streamId)

  const videoRef = useRef(null)
  const hlsRef = useRef(null)

  // Fetch full movie details (includes mpa_rating) if we have the id
  useEffect(() => {
    const id = state?.movie?.id || (state?.media?.type === 'movie' ? state.media.id : null)
    if (!id) return
    getMovie(id)
      .then(data => { const d = data?.data?.movie; if (d) setMovie(d) })
      .catch(() => {})
  }, [state?.movie?.id, state?.media?.id])

  useEffect(() => {
    if (!hlsUrl || !videoRef.current) return

    if (Hls.isSupported()) {
      const hls = new Hls({ lowLatencyMode: false, backBufferLength: 90 })
      hls.loadSource(hlsUrl)
      hls.attachMedia(videoRef.current)
      hls.on(Hls.Events.MANIFEST_PARSED, () => videoRef.current?.play().catch(() => {}))
      hls.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) hls.destroy() })
      hlsRef.current = hls
    } else if (videoRef.current.canPlayType('application/vnd.apple.mpegurl')) {
      videoRef.current.src = hlsUrl
      videoRef.current.play().catch(() => {})
    }

    return () => { hlsRef.current?.destroy(); hlsRef.current = null }
  }, [hlsUrl])

  const isLoading = !hlsUrl && !error
  const showStats = (status === 'downloading' || status === 'transcoding') &&
                    (downloadSpeed > 0 || peers > 0 || progress > 0)

  const mpaRating = movie?.mpa_rating?.toUpperCase()
  const mpaInfo   = mpaRating ? MPA_INFO[mpaRating] : null
  const genreHints = (movie?.genres || [])
    .map(g => GENRE_HINTS[g.toLowerCase()])
    .filter(Boolean)

  return (
    <div className="watch-page">
      {/* Header */}
      <header className="watch-header">
        <button className="watch-back" onClick={() => navigate('/')}>
          ← Back
        </button>
        {(movie || tvMedia) && (
          <div className="watch-header-info">
            <span className="watch-header-title">
              {tvMedia
                ? `${tvMedia.show} — S${tvMedia.season?.toString().padStart(2,'0')}E${tvMedia.episode?.toString().padStart(2,'0')}`
                : movie?.title}
            </span>
            {movie?.year && <span className="watch-header-year">{movie.year}</span>}
            {movie?.rating > 0 && (
              <span className="watch-header-rating">★ {movie.rating.toFixed(1)}</span>
            )}
          </div>
        )}
        <a href="/" className="watch-logo">🍿</a>
      </header>

      {/* Player area */}
      <div className="watch-player-wrap">
        {isLoading && (
          <div className="watch-loading">
            <div className="player-spinner-ring">
              <div className="player-spinner-arc" />
            </div>
            <p className="player-step">{STATUS_LABELS[status] || 'Loading...'}</p>

            {showStats && (
              <div className="player-download" style={{ marginTop: 4 }}>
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

            {status === 'transcoding' && !showStats && (
              <div className="player-wave">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="player-wave-bar" style={{ animationDelay: `${i * 0.12}s` }} />
                ))}
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="watch-error">
            <span className="player-error-icon">⚠</span>
            <p className="player-error-title">Stream Failed</p>
            <p className="player-error-msg">{error}</p>
            <button className="btn btn-secondary" onClick={() => navigate('/')}>Go Back</button>
          </div>
        )}

        <video
          ref={videoRef}
          className="watch-video"
          style={{ opacity: hlsUrl ? 1 : 0 }}
          controls
          playsInline
        />
      </div>

      {/* TV episode info panel */}
      {tvMedia && (
        <div className="watch-info-section">
          <div className="watch-desc-col">
            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>{tvMedia.show}</h2>
            <p className="watch-description" style={{ marginBottom: 0 }}>{tvMedia.title}</p>
          </div>
          {tvMedia.image && (
            <div className="watch-guide-col" style={{ padding: 0, overflow: 'hidden', border: 'none' }}>
              <img src={tvMedia.image} alt={tvMedia.show} style={{ width: '100%', borderRadius: 10 }} />
            </div>
          )}
        </div>
      )}

      {/* Movie info + parents guide */}
      {movie && (
        <div className="watch-info-section">
          {/* Left: description */}
          <div className="watch-desc-col">
            {movie.genres?.length > 0 && (
              <div className="modal-genres" style={{ marginBottom: 14 }}>
                {movie.genres.map(g => <span key={g} className="genre-tag">{g}</span>)}
              </div>
            )}
            {movie.description_full && (
              <p className="watch-description">{movie.description_full}</p>
            )}
            <div className="watch-meta-row">
              {movie.runtime > 0 && (
                <span>⏱ {Math.floor(movie.runtime / 60)}h {movie.runtime % 60}m</span>
              )}
              {movie.language && (
                <span>🌐 {movie.language.toUpperCase()}</span>
              )}
              {movie.yt_trailer_code && (
                <a
                  href={`https://www.youtube.com/watch?v=${movie.yt_trailer_code}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-trailer"
                  style={{ marginLeft: 'auto' }}
                >
                  ▷ Trailer
                </a>
              )}
            </div>
          </div>

          {/* Right: parents guide */}
          <div className="watch-guide-col">
            <h3 className="guide-heading">Parents Guide</h3>

            {mpaRating ? (
              <div className="mpa-block">
                <div className="mpa-badge-large" style={{ background: mpaInfo?.color || '#374151' }}>
                  {mpaRating}
                </div>
                <div className="mpa-text">
                  <span className="mpa-rating-name">{mpaRating}</span>
                  {mpaInfo && <span className="mpa-rating-desc">{mpaInfo.desc}</span>}
                </div>
              </div>
            ) : (
              <p className="guide-unrated">Rating not available</p>
            )}

            {genreHints.length > 0 && (
              <div className="guide-hints">
                <p className="guide-hints-title">Content based on genres:</p>
                {genreHints.map((hint, i) => (
                  <div key={i} className="guide-hint-row">
                    <span className="guide-hint-icon">{hint.icon}</span>
                    <span>{hint.text}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="guide-omdb-note">
              Detailed guide (violence, language, nudity) coming soon
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
