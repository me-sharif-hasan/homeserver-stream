import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import MovieGrid from '../components/MovieGrid'
import MovieModal from '../components/MovieModal'
import SearchBar from '../components/SearchBar'
import FilterBar from '../components/FilterBar'
import { startStream } from '../services/api'

export default function HomePage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [genre, setGenre] = useState('all')
  const [sortBy, setSortBy] = useState('download_count')
  const [minimumRating, setMinimumRating] = useState(0)
  const [selectedMovie, setSelectedMovie] = useState(null)

  const handlePlay = useCallback(async (magnetUrl) => {
    try {
      const { streamId } = await startStream(magnetUrl)
      setSelectedMovie(null)
      navigate(`/watch/${streamId}`, { state: { movie: selectedMovie } })
    } catch (err) {
      console.error('Failed to start stream:', err)
    }
  }, [navigate, selectedMovie])

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <a href="/" className="logo" aria-label="PopcornWeb home">
            <span className="logo-mark">🍿</span>
            <span className="logo-name">PopcornWeb</span>
          </a>
          <SearchBar value={query} onChange={setQuery} />
        </div>
      </header>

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
          onPlay={handlePlay}
        />
      )}
    </div>
  )
}
