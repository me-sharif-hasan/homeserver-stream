import { Router } from 'express'

const router = Router()
const YTS_BASE = 'https://yts.gg/api/v2'

router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 20, genre = 'all', sort_by = 'download_count', query = '', minimumRating = 0 } = req.query
    const params = new URLSearchParams({ page, limit, sort_by })
    if (genre && genre !== 'all') params.set('genre', genre)
    if (query) params.set('query_term', query)
    if (minimumRating > 0) params.set('minimum_rating', minimumRating)

    const response = await fetch(`${YTS_BASE}/list_movies.json?${params}`)
    const data = await response.json()
    res.json(data)
  } catch (err) {
    console.error('Movies fetch error:', err.message)
    res.status(500).json({ error: 'Failed to fetch movies' })
  }
})

router.get('/:id', async (req, res) => {
  try {
    const url = `${YTS_BASE}/movie_details.json?movie_id=${req.params.id}&with_images=true&with_cast=true`
    const response = await fetch(url)
    const data = await response.json()
    res.json(data)
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch movie' })
  }
})

export default router
