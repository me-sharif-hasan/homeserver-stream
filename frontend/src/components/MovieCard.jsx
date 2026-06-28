export default function MovieCard({ movie, onClick }) {
  const { title, year, rating, medium_cover_image, genres } = movie

  return (
    <article className="movie-card" onClick={() => onClick(movie)} tabIndex={0}
      onKeyDown={e => e.key === 'Enter' && onClick(movie)}
      role="button"
      aria-label={`${title} (${year})`}
    >
      <div className="card-poster-wrap">
        <img
          src={medium_cover_image}
          alt={title}
          className="card-poster"
          loading="lazy"
          decoding="async"
        />
        <div className="card-overlay">
          <div className="card-play-btn" aria-hidden="true">▶</div>
        </div>
        {rating > 0 && (
          <div className="card-rating">
            <span className="card-rating-star">★</span>
            {rating.toFixed(1)}
          </div>
        )}
      </div>
      <div className="card-info">
        <h3 className="card-title">{title}</h3>
        <span className="card-year">{year}</span>
      </div>
    </article>
  )
}
