import { useState } from 'react'

export default function MagnetPlay({ onPlay }) {
  const [magnet, setMagnet] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError]   = useState(null)

  const valid = magnet.trim().startsWith('magnet:?')

  const handlePlay = async () => {
    if (!valid) return
    setError(null)
    setLoading(true)
    try {
      await onPlay(magnet.trim(), { type: 'magnet', title: 'Custom Magnet' })
    } catch (err) {
      setError(err.message)
    }
    setLoading(false)
  }

  return (
    <div className="magnet-wrap">
      <div className="magnet-card">
        <div className="magnet-icon">🧲</div>
        <h2 className="magnet-title">Play any magnet link</h2>
        <p className="magnet-sub">Paste a magnet link from any source — 1337x, The Pirate Bay, EZTV, etc.</p>

        <textarea
          className="magnet-input"
          placeholder="magnet:?xt=urn:btih:..."
          value={magnet}
          onChange={e => { setMagnet(e.target.value); setError(null) }}
          rows={3}
          spellCheck={false}
        />

        {error && <p className="magnet-error">{error}</p>}

        <button
          className="btn btn-play magnet-btn"
          onClick={handlePlay}
          disabled={!valid || loading}
        >
          {loading ? 'Starting...' : '▶ Play'}
        </button>
      </div>
    </div>
  )
}
