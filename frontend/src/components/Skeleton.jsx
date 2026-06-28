export function SkeletonCard() {
  return (
    <div className="movie-card skeleton-card" aria-hidden="true">
      <div className="card-poster-wrap">
        <div className="skeleton skeleton-poster" />
      </div>
      <div className="card-info">
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-year" />
      </div>
    </div>
  )
}

export function SkeletonGrid({ count = 20 }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => <SkeletonCard key={i} />)}
    </>
  )
}
