import { useState, useCallback, useRef, useEffect } from 'react'
import { searchShows, getTrendingShows } from '../services/api'
import ShowModal from './ShowModal'

function ShowGrid({ shows, onSelect }) {
  if (!shows.length) return null
  return (
    <div className="tv-show-grid">
      {shows.map(show => (
        <div key={show.id} className="tv-show-card" onClick={() => onSelect(show)}
          tabIndex={0} onKeyDown={e => e.key === 'Enter' && onSelect(show)}>
          <div className="tv-poster-wrap">
            {show.image
              ? <img src={show.image} alt={show.name} className="tv-poster" />
              : <div className="tv-poster-placeholder">📺</div>
            }
            {show.rating && (
              <div className="card-rating">
                <span className="card-rating-star">★</span>
                {show.rating}
              </div>
            )}
            <div className="card-overlay">
              <div className="card-play-btn">▶</div>
            </div>
          </div>
          <div className="card-info">
            <div className="card-title">{show.name}</div>
            <span className="card-year">
              {show.premiered}{show.network ? ` · ${show.network}` : ''}
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}

export default function TVSearch({ onPlay }) {
  const [query, setQuery]         = useState('')
  const [trending, setTrending]   = useState([])
  const [results, setResults]     = useState([])
  const [loading, setLoading]     = useState(true)
  const [searching, setSearching] = useState(false)
  const [selected, setSelected]   = useState(null)
  const debounceRef = useRef(null)

  // Load trending on mount
  useEffect(() => {
    getTrendingShows()
      .then(setTrending)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const handleChange = useCallback((e) => {
    const q = e.target.value
    setQuery(q)
    clearTimeout(debounceRef.current)
    if (!q.trim()) { setResults([]); return }
    debounceRef.current = setTimeout(async () => {
      setSearching(true)
      try { setResults(await searchShows(q)) } catch {}
      setSearching(false)
    }, 450)
  }, [])

  const isSearching = query.trim().length > 0
  const showList    = isSearching ? results : trending
  const sectionLabel = isSearching ? null : "What's on today"

  return (
    <div className="tv-search-wrap">
      <div className="tv-search-bar">
        <span className="search-icon">⌕</span>
        <input
          className="search-input"
          type="text"
          placeholder="Search TV shows..."
          value={query}
          onChange={handleChange}
        />
        {query && (
          <button className="search-clear" onClick={() => { setQuery(''); setResults([]) }}>✕</button>
        )}
      </div>

      {sectionLabel && !loading && trending.length > 0 && (
        <h2 className="tv-section-label">{sectionLabel}</h2>
      )}

      {(loading || searching) && (
        <div className="tv-search-hint">{loading ? 'Loading...' : 'Searching...'}</div>
      )}

      {!loading && !searching && isSearching && results.length === 0 && (
        <div className="grid-empty">
          <div className="grid-empty-icon">📺</div>
          <p>No shows found</p>
        </div>
      )}

      {!loading && !searching && (
        <ShowGrid shows={showList} onSelect={setSelected} />
      )}

      {selected && (
        <ShowModal show={selected} onClose={() => setSelected(null)} onPlay={onPlay} />
      )}
    </div>
  )
}
