import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import MovieGrid from '../components/MovieGrid'
import MovieModal from '../components/MovieModal'
import SearchBar from '../components/SearchBar'
import FilterBar from '../components/FilterBar'
import TVSearch from '../components/TVSearch'
import MagnetPlay from '../components/MagnetPlay'
import { startStream } from '../services/api'

const TABS = [
  { id: 'movies', label: '🎬 Movies' },
  { id: 'tv',     label: '📺 TV Series' },
  { id: 'magnet', label: '🧲 Magnet' },
]

export default function HomePage() {
  const navigate = useNavigate()
  const [tab, setTab]           = useState('movies')
  const [query, setQuery]       = useState('')
  const [genre, setGenre]       = useState('all')
  const [sortBy, setSortBy]     = useState('download_count')
  const [minimumRating, setMinimumRating] = useState(0)
  const [selectedMovie, setSelectedMovie] = useState(null)

  const handlePlay = useCallback(async (magnetUrl, media) => {
    const { streamId } = await startStream(magnetUrl)
    setSelectedMovie(null)
    navigate(`/watch/${streamId}`, { state: { media } })
  }, [navigate])

  // Movie play passes the movie object as media
  const handleMoviePlay = useCallback(async (magnetUrl) => {
    return handlePlay(magnetUrl, { type: 'movie', ...selectedMovie })
  }, [handlePlay, selectedMovie])

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <a href="/" className="logo" aria-label="PopcornWeb home">
            <span className="logo-mark">🍿</span>
            <span className="logo-name">PopcornWeb</span>
          </a>
          {tab === 'movies' && <SearchBar value={query} onChange={setQuery} />}
        </div>
      </header>

      {/* Tab bar */}
      <div className="tab-bar">
        {TABS.map(t => (
          <button
            key={t.id}
            className={`tab-btn ${tab === t.id ? 'active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'movies' && (
        <>
          <FilterBar
            genre={genre}
            sortBy={sortBy}
            minimumRating={minimumRating}
            onGenreChange={setGenre}
            onSortChange={setSortBy}
            onRatingChange={setMinimumRating}
          />
          <main className="main">
            <MovieGrid
              query={query}
              genre={genre}
              sortBy={sortBy}
              minimumRating={minimumRating}
              onSelectMovie={setSelectedMovie}
            />
          </main>
          {selectedMovie && (
            <MovieModal
              movie={selectedMovie}
              onClose={() => setSelectedMovie(null)}
              onPlay={handleMoviePlay}
            />
          )}
        </>
      )}

      {tab === 'tv' && (
        <main className="main">
          <TVSearch onPlay={handlePlay} />
        </main>
      )}

      {tab === 'magnet' && (
        <main className="main">
          <MagnetPlay onPlay={handlePlay} />
        </main>
      )}
    </div>
  )
}
