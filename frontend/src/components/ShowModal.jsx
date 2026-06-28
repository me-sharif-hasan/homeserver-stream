import { useEffect, useRef, useState, useMemo } from 'react'
import { getEpisodes } from '../services/api'

function formatSize(bytes) {
  const mb = parseInt(bytes) / 1024 / 1024
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${Math.round(mb)} MB`
}

function qualityFrom(title) {
  if (/2160p/i.test(title)) return { label: '4K',    cls: 'badge-4k' }
  if (/1080p/i.test(title)) return { label: '1080p', cls: 'badge-hd' }
  if (/720p/i.test(title))  return { label: '720p',  cls: 'badge-hd' }
  return { label: 'SD', cls: 'badge-sd' }
}

export default function ShowModal({ show, onClose, onPlay }) {
  const overlayRef = useRef(null)
  const [episodes, setEpisodes]     = useState([])
  const [loading, setLoading]       = useState(false)
  const [error, setError]           = useState(null)
  const [activeSeason, setActiveSeason] = useState(null)
  const [starting, setStarting]     = useState(null)

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [onClose])

  useEffect(() => {
    if (!show.imdb) { setError('No IMDb ID — cannot fetch episodes'); return }
    setLoading(true)
    getEpisodes(show.imdb)
      .then(data => {
        setEpisodes(data)
        // Default to highest season number
        const seasons = [...new Set(data.map(e => parseInt(e.season) || 0))].sort((a, b) => b - a)
        if (seasons.length) setActiveSeason(seasons[0])
      })
      .catch(() => setError('Failed to load episodes'))
      .finally(() => setLoading(false))
  }, [show.imdb])

  // Group episodes by season, deduplicate by (season, episode, quality-bucket)
  const seasons = useMemo(() => {
    const map = {}
    for (const ep of episodes) {
      const s = parseInt(ep.season) || 0
      if (!map[s]) map[s] = []
      map[s].push(ep)
    }
    // Sort episodes within each season
    for (const s of Object.keys(map)) {
      map[s].sort((a, b) => {
        const ea = parseInt(a.episode) || 0
        const eb = parseInt(b.episode) || 0
        return ea !== eb ? ea - eb : b.seeds - a.seeds
      })
    }
    return map
  }, [episodes])

  const seasonList = Object.keys(seasons).map(Number).sort((a, b) => b - a)
  const currentEps = activeSeason !== null ? (seasons[activeSeason] || []) : []

  const handlePlay = async (ep) => {
    setStarting(ep.id)
    await onPlay(ep.magnet_url, {
      type: 'tv',
      title: ep.title,
      show: show.name,
      season: ep.season,
      episode: ep.episode,
      image: show.image,
      imdb: show.imdb,
    })
    setStarting(null)
  }

  return (
    <div className="modal-overlay" ref={overlayRef}
      onClick={e => e.target === overlayRef.current && onClose()}
      role="dialog" aria-modal="true" aria-label={show.name}>

      {show.image && (
        <div className="modal-backdrop" style={{ backgroundImage: `url(${show.image})` }} aria-hidden="true" />
      )}

      <div className="modal show-modal">
        <button className="modal-close" onClick={onClose} aria-label="Close">✕</button>

        <div className="modal-body">
          {/* Poster */}
          <div className="modal-poster-col">
            {show.image
              ? <img src={show.image} alt={show.name} className="modal-poster" />
              : <div className="tv-poster-placeholder modal-poster" style={{ fontSize: 48 }}>📺</div>
            }
          </div>

          {/* Info */}
          <div className="modal-info-col">
            <h1 className="modal-title">{show.name}</h1>
            <div className="modal-meta">
              {show.premiered && <span className="meta-year">{show.premiered}</span>}
              {show.network && <><span className="meta-dot">·</span><span>{show.network}</span></>}
              {show.status  && <><span className="meta-dot">·</span><span>{show.status}</span></>}
              {show.rating  && <><span className="meta-dot">·</span><span className="meta-rating">★ {show.rating}</span></>}
            </div>

            {show.genres?.length > 0 && (
              <div className="modal-genres">
                {show.genres.map(g => <span key={g} className="genre-tag">{g}</span>)}
              </div>
            )}

            {show.summary && (
              <p className="modal-description">{show.summary}</p>
            )}

            {/* Season tabs */}
            {seasonList.length > 0 && (
              <div className="season-tabs">
                {seasonList.map(s => (
                  <button
                    key={s}
                    className={`season-tab ${activeSeason === s ? 'active' : ''}`}
                    onClick={() => setActiveSeason(s)}
                  >
                    {s === 0 ? 'Specials' : `Season ${s}`}
                  </button>
                ))}
              </div>
            )}

            {/* Episode list */}
            <div className="episode-list">
              {loading && <p className="text-muted">Loading episodes...</p>}
              {error   && <p className="text-muted">{error}</p>}
              {!loading && !error && currentEps.length === 0 && activeSeason !== null && (
                <p className="text-muted">No episodes found for this season</p>
              )}
              {currentEps.map(ep => {
                const q = qualityFrom(ep.title)
                return (
                  <div key={ep.id} className="torrent-row">
                    <div className="torrent-info">
                      <span className="ep-label">E{ep.episode.toString().padStart(2, '0')}</span>
                      <span className={`quality-badge ${q.cls}`}>{q.label}</span>
                      <span className="torrent-size">{formatSize(ep.size_bytes)}</span>
                      <span className="torrent-seeds" title="Seeds">
                        <span className="seed-dot" style={{ background: ep.seeds > 0 ? '#22c55e' : '#6b7280' }} />
                        {ep.seeds}↑
                      </span>
                    </div>
                    <button
                      className="btn btn-play"
                      onClick={() => handlePlay(ep)}
                      disabled={starting !== null}
                    >
                      {starting === ep.id ? '...' : '▶ Play'}
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
