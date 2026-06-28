import { useState, useEffect } from 'react'

export function useStreamStatus(streamId) {
  const [status, setStatus] = useState('connecting')
  const [progress, setProgress] = useState(0)
  const [peers, setPeers] = useState(0)
  const [downloadSpeed, setDownloadSpeed] = useState(0)
  const [hlsUrl, setHlsUrl] = useState(null)
  const [message, setMessage] = useState('Connecting to peers...')
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!streamId) return

    const es = new EventSource(`/api/stream/${streamId}/status`)

    es.onmessage = (ev) => {
      const d = JSON.parse(ev.data)
      setStatus(d.status)
      if (d.progress !== undefined) setProgress(d.progress)
      if (d.peers !== undefined) setPeers(d.peers)
      if (d.downloadSpeed !== undefined) setDownloadSpeed(d.downloadSpeed)
      if (d.message) setMessage(d.message)
      if (d.hlsUrl) { setHlsUrl(d.hlsUrl); setMessage('') }
      if (d.status === 'error') { setError(d.message || 'Stream failed'); es.close() }
    }

    es.onerror = () => {
      setError('Lost connection to stream server')
      setStatus('error')
      es.close()
    }

    return () => es.close()
  }, [streamId])

  return { status, progress, peers, downloadSpeed, hlsUrl, message, error }
}
