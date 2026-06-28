const BASE = '/api'

const YTS_TRACKERS = [
  'udp://open.demonii.com:1337/announce',
  'udp://tracker.openbittorrent.com:80',
  'udp://tracker.coppersurfer.tk:6969',
  'udp://glotorrents.pw:6969/announce',
  'udp://tracker.opentrackr.org:1337/announce',
  'udp://p4p.arenabg.com:1337',
  'udp://tracker.leechers-paradise.org:6969',
].map(t => `tr=${encodeURIComponent(t)}`).join('&')

export function buildMagnet(hash, title) {
  return `magnet:?xt=urn:btih:${hash}&dn=${encodeURIComponent(title)}&${YTS_TRACKERS}`
}

export async function getMovies({ page = 1, limit = 20, genre = 'all', sort_by = 'download_count', query = '', minimumRating = 0 } = {}) {
  const params = new URLSearchParams({ page, limit, sort_by })
  if (genre && genre !== 'all') params.set('genre', genre)
  if (query) params.set('query', query)
  if (minimumRating > 0) params.set('minimumRating', minimumRating)

  const res = await fetch(`${BASE}/movies?${params}`)
  if (!res.ok) throw new Error('Failed to fetch movies')
  return res.json()
}

export async function getMovie(id) {
  const res = await fetch(`${BASE}/movies/${id}`)
  if (!res.ok) throw new Error('Failed to fetch movie')
  return res.json()
}

export async function startStream(magnetUrl) {
  const res = await fetch(`${BASE}/stream/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ magnetUrl }),
  })
  if (!res.ok) throw new Error('Failed to start stream')
  return res.json()
}

export function stopStream(streamId) {
  return fetch(`${BASE}/stream/${streamId}`, { method: 'DELETE' })
}

export async function getTrendingShows() {
  const res = await fetch(`${BASE}/tv/trending`)
  if (!res.ok) throw new Error('Failed to fetch trending shows')
  return res.json()
}

export async function searchShows(q) {
  const res = await fetch(`${BASE}/tv/search?q=${encodeURIComponent(q)}`)
  if (!res.ok) throw new Error('Failed to search shows')
  return res.json()
}

export async function getEpisodes(imdb) {
  const res = await fetch(`${BASE}/tv/episodes?imdb=${encodeURIComponent(imdb)}`)
  if (!res.ok) throw new Error('Failed to fetch episodes')
  return res.json()
}
