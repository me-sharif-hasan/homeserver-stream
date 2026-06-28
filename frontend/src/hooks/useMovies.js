import { useState, useEffect, useCallback } from 'react'
import { getMovies } from '../services/api'

const LIMIT = 20

export function useMovies({ genre, sort_by, query, minimumRating }) {
  const [movies, setMovies] = useState([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const [error, setError] = useState(null)
  const [debouncedQuery, setDebouncedQuery] = useState(query)

  // Debounce search query — avoids a fetch on every keystroke
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 450)
    return () => clearTimeout(t)
  }, [query])

  const fetchPage = useCallback(async (pageNum, reset) => {
    setLoading(true)
    setError(null)
    try {
      const data = await getMovies({
        page: pageNum,
        limit: LIMIT,
        genre,
        sort_by,
        query: debouncedQuery,
        minimumRating,
      })
      const list = data?.data?.movies || []
      const total = data?.data?.movie_count || 0

      setMovies(prev => (reset ? list : [...prev, ...list]))
      setPage(pageNum + 1)
      setHasMore(pageNum * LIMIT < total && list.length === LIMIT)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
      if (reset) setInitialLoading(false)
    }
  }, [genre, sort_by, debouncedQuery, minimumRating])

  // fetchPage changes whenever a filter changes, so depending on it covers all cases
  useEffect(() => {
    setInitialLoading(true)
    setMovies([])
    setPage(1)
    setHasMore(true)
    fetchPage(1, true)
  }, [fetchPage])

  const loadMore = useCallback(() => {
    if (!loading && hasMore) fetchPage(page, false)
  }, [loading, hasMore, page, fetchPage])

  return { movies, loading, initialLoading, error, hasMore, loadMore }
}
