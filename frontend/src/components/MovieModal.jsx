import { useEffect, useRef, useState } from 'react'
import { buildMagnet } from '../services/api'

function formatSize(size) {
  return size || '—'
}

function QualityBadge({ quality }) {
  const cls = quality === '2160p' ? 'badge-4k' : quality === '1080p' ? 'badge-hd' : 'badge-sd'
  return <span className={`quality-badge ${cls}`}>{quality}</span>
}

export default function MovieModal({ movie, onClose, onPlay }) {
  const overlayRef = useRef(null)
  const [starting, setStarting] = useState(null)

  // Close on Escape
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [onClose])

  const handleOverlayClick = (e) => {
    if (e.target === overlayRef.current) onClose()
  }

  const {
    title,
    year,
    rating,
    runtime,
    genres = [],
    description_full,
    large_cover_image,
    background_image_original,
    torrents = [],
    language,
    yt_trailer_code,
  } = movie

  // Sort torrents: best quality first, more seeds preferred
  const sortedTorrents = [...torrents].sort((a, b) => {
    const qualityOrder = { '2160p': 0, '1080p': 1, '720p': 2, '480p': 3 }
    const qa = qualityOrder[a.quality] ?? 9
    const qb = qualityOrder[b.quality] ?? 9
    return qa !== qb ? qa - qb : b.seeds - a.seeds
  })

  const handlePlay = async (torrent) => {
    const key = `${torrent.quality}-${torrent.type}`
    setStarting(key)
    const magnet = buildMagnet(torrent.hash, `${title} (${year})`)
    await onPlay(magnet)
    setStarting(null)
  }

  return (
    <div className="modal-overlay" ref={overlayRef} onClick={handleOverlayClick} role="dialog" aria-modal="true" aria-label={title}>
      {background_image_original && (
        <div
          className="modal-backdrop"
          style={{ backgroundImage: `url(${background_image_original})` }}
          aria-hidden="true"
        />
      )}

      <div className="modal">
        <button className="modal-close" onClick={onClose} aria-label="Close">✕</button>

        <div className="modal-body">
          <div className="modal-poster-col">
            <img src={large_cover_image} alt={title} className="modal-poster" />
          </div>

          <div className="modal-info-col">
            <h1 className="modal-title">{title}</h1>
            <div className="modal-meta">
              <span className="meta-year">{year}</span>
              {runtime > 0 && <span className="meta-dot">·</span>}
              {runtime > 0 && <span>{Math.floor(runtime / 60)}h {runtime % 60}m</span>}
              {language && <span className="meta-dot">·</span>}
              {language && <span className="meta-lang">{language.toUpperCase()}</span>}
              {rating > 0 && (
                <>
                  <span className="meta-dot">·</span>
                  <span className="meta-rating">★ {rating.toFixed(1)}</span>
                </>
              )}
            </div>

            {genres.length > 0 && (
              <div className="modal-genres">
                {genres.map(g => <span key={g} className="genre-tag">{g}</span>)}
              </div>
            )}

            {description_full && (
              <p className="modal-description">{description_full}</p>
            )}

            <div className="modal-torrents">
              <h3 className="torrents-heading">Available Qualities</h3>
              {sortedTorrents.length === 0 && (
                <p className="text-muted">No torrents available</p>
              )}
              {sortedTorrents.map((t) => (
                <div key={`${t.quality}-${t.type}`} className="torrent-row">
                  <div className="torrent-info">
                    <QualityBadge quality={t.quality} />
                    <span className="torrent-type">{t.type}</span>
                    <span className="torrent-size">{formatSize(t.size)}</span>
                    <span className="torrent-seeds" title="Seeds / Peers">
                      <span className="seed-dot" />
                      {t.seeds}↑ {t.peers}↓
                    </span>
                  </div>
                  <button
                    className="btn btn-play"
                    onClick={() => handlePlay(t)}
                    disabled={!t.hash || starting !== null}
                  >
                    {starting === `${t.quality}-${t.type}` ? '...' : '▶ Play'}
                  </button>
                </div>
              ))}
            </div>

            {yt_trailer_code && (
              <a
                href={`https://www.youtube.com/watch?v=${yt_trailer_code}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-trailer"
              >
                ▷ Watch Trailer
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
