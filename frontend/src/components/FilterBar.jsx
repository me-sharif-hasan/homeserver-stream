const GENRES = [
  'all', 'action', 'adventure', 'animation', 'biography', 'comedy',
  'crime', 'documentary', 'drama', 'family', 'fantasy', 'horror',
  'music', 'mystery', 'romance', 'sci-fi', 'sport', 'thriller',
  'war', 'western',
]

const SORT_OPTIONS = [
  { value: 'download_count', label: 'Most Downloaded' },
  { value: 'rating', label: 'Top Rated' },
  { value: 'date_added', label: 'Latest' },
  { value: 'seeds', label: 'Most Seeded' },
  { value: 'year', label: 'By Year' },
  { value: 'title', label: 'A–Z' },
]

const RATING_OPTIONS = [
  { value: 0, label: 'Any Rating' },
  { value: 5, label: '5+ ★' },
  { value: 6, label: '6+ ★' },
  { value: 7, label: '7+ ★' },
  { value: 8, label: '8+ ★' },
  { value: 9, label: '9+ ★' },
]

export default function FilterBar({ genre, sortBy, minimumRating, onGenreChange, onSortChange, onRatingChange }) {
  return (
    <div className="filter-bar">
      <div className="filter-group">
        <label className="filter-label">Genre</label>
        <select
          className="filter-select"
          value={genre}
          onChange={e => onGenreChange(e.target.value)}
        >
          {GENRES.map(g => (
            <option key={g} value={g}>
              {g === 'all' ? 'All Genres' : g.charAt(0).toUpperCase() + g.slice(1)}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-group">
        <label className="filter-label">Sort By</label>
        <select
          className="filter-select"
          value={sortBy}
          onChange={e => onSortChange(e.target.value)}
        >
          {SORT_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      <div className="filter-group">
        <label className="filter-label">Min Rating</label>
        <select
          className="filter-select"
          value={minimumRating}
          onChange={e => onRatingChange(Number(e.target.value))}
        >
          {RATING_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>
    </div>
  )
}
