import { Router } from 'express'

const router = Router()
const TVMAZE  = 'https://api.tvmaze.com'
const EZTV    = 'https://eztv.re/api'
const UA      = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36'

// Today's shows — broadcast + streaming schedule, deduped and sorted by rating
router.get('/trending', async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10)
    const [broadcast, streaming] = await Promise.all([
      fetch(`${TVMAZE}/schedule?country=US&date=${today}`, { headers: { 'User-Agent': UA } }).then(r => r.json()),
      fetch(`${TVMAZE}/schedule/web?date=${today}`,         { headers: { 'User-Agent': UA } }).then(r => r.json()),
    ])

    const seen = new Set()
    const shows = []

    const addShow = (s) => {
      if (!s || seen.has(s.id) || !s.image) return
      seen.add(s.id)
      shows.push({
        id:        s.id,
        name:      s.name,
        imdb:      s.externals?.imdb,
        status:    s.status,
        genres:    s.genres || [],
        rating:    s.rating?.average,
        image:     s.image.medium,
        premiered: s.premiered?.slice(0, 4) || null,
        network:   s.network?.name || s.webChannel?.name || null,
        summary:   s.summary?.replace(/<[^>]+>/g, '') || null,
      })
    }

    for (const ep of broadcast) addShow(ep.show)
    for (const ep of streaming) addShow(ep._embedded?.show)

    shows.sort((a, b) => (b.rating || 0) - (a.rating || 0))
    res.json(shows)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Search TV shows via TVMaze
router.get('/search', async (req, res) => {
  const { q } = req.query
  if (!q) return res.json([])
  try {
    const r = await fetch(`${TVMAZE}/search/shows?q=${encodeURIComponent(q)}`, {
      headers: { 'User-Agent': UA },
    })
    const data = await r.json()
    const shows = data.map(({ show }) => ({
      id:        show.id,
      name:      show.name,
      imdb:      show.externals?.imdb,
      status:    show.status,
      genres:    show.genres || [],
      rating:    show.rating?.average,
      image:     show.image?.medium || null,
      premiered: show.premiered?.slice(0, 4) || null,
      network:   show.network?.name || show.webChannel?.name || null,
      summary:   show.summary?.replace(/<[^>]+>/g, '') || null,
    }))
    res.json(shows)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Get all episodes from EZTV for a show by IMDb ID
router.get('/episodes', async (req, res) => {
  const { imdb } = req.query
  if (!imdb) return res.json([])

  // Strip "tt" prefix but keep leading zeros — EZTV matches on the full string
  const imdbNum = imdb.replace(/^tt/, '')

  try {
    let all  = []
    let page = 1
    let total = Infinity

    while (all.length < total && all.length < 500) {
      const r = await fetch(
        `${EZTV}/get-torrents?limit=100&page=${page}&imdb_id=${imdbNum}`,
        { headers: { 'User-Agent': UA } },
      )
      const data = await r.json()
      if (page === 1) total = data.torrents_count || 0
      const batch = data.torrents || []
      if (batch.length === 0) break
      all.push(...batch)
      page++
    }

    res.json(all)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

export default router
