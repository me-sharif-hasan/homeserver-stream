import { useEffect, useRef, useCallback } from 'react'
import MovieCard from './MovieCard'
import { SkeletonGrid } from './Skeleton'
import { useMovies } from '../hooks/useMovies'

export default function MovieGrid({ query, genre, sortBy, minimumRating, onSelectMovie }) {
  const { movies, loading, initialLoading, error, hasMore, loadMore } = useMovies({
    genre,
    sort_by: sortBy,
    query,
    minimumRating,
  })

  // Sentinel div for infinite scroll
  const sentinelRef = useRef(null)
  const observer = useRef(null)

  const handleSentinel = useCallback(
    (entries) => {
      if (entries[0].isIntersecting && !loading && hasMore) loadMore()
    },
    [loading, hasMore, loadMore]
  )

  useEffect(() => {
    observer.current?.disconnect()
    observer.current = new IntersectionObserver(handleSentinel, { rootMargin: '400px' })
    if (sentinelRef.current) observer.current.observe(sentinelRef.current)
    return () => observer.current?.disconnect()
  }, [handleSentinel])

  if (initialLoading) {
    return (
      <div className="movie-grid">
        <SkeletonGrid count={20} />
      </div>
    )
  }

  if (error) {
    return (
      <div className="grid-empty">
        <p className="grid-empty-icon">⚠</p>
        <p>Failed to load movies</p>
        <p className="grid-empty-sub">{error}</p>
      </div>
    )
  }

  if (!movies.length) {
    return (
      <div className="grid-empty">
        <p className="grid-empty-icon">🎬</p>
        <p>No movies found</p>
        <p className="grid-empty-sub">Try different filters or search terms</p>
      </div>
    )
  }

  return (
    <>
      <div className="movie-grid">
        {movies.map(movie => (
          <MovieCard key={movie.id} movie={movie} onClick={onSelectMovie} />
        ))}
        {loading && <SkeletonGrid count={8} />}
      </div>

      {/* Intersection sentinel — invisible element at bottom */}
      <div ref={sentinelRef} className="scroll-sentinel" aria-hidden="true" />

      {!hasMore && movies.length > 0 && (
        <p className="end-message">— {movies.length} movies loaded —</p>
      )}
    </>
  )
}
