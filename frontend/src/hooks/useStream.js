import { useState, useRef, useCallback } from 'react'
import { startStream, stopStream } from '../services/api'

export function useStream() {
  const [streamId, setStreamId] = useState(null)
  const [status, setStatus] = useState(null)
  const [progress, setProgress] = useState(0)
  const [peers, setPeers] = useState(0)
  const [downloadSpeed, setDownloadSpeed] = useState(0)
  const [hlsUrl, setHlsUrl] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(null)

  const esRef = useRef(null)
  const activeIdRef = useRef(null)

  const start = useCallback(async (magnetUrl) => {
    // Tear down previous stream
    esRef.current?.close()
    if (activeIdRef.current) stopStream(activeIdRef.current)

    setStatus('connecting')
    setProgress(0)
    setPeers(0)
    setDownloadSpeed(0)
    setHlsUrl(null)
    setError(null)
    setMessage('Connecting to peers...')

    try {
      const { streamId: id } = await startStream(magnetUrl)
      activeIdRef.current = id
      setStreamId(id)

      const es = new EventSource(`/api/stream/${id}/status`)
      esRef.current = es

      es.onmessage = (ev) => {
        const d = JSON.parse(ev.data)
        setStatus(d.status)
        if (d.progress !== undefined) setProgress(d.progress)
        if (d.peers !== undefined) setPeers(d.peers)
        if (d.downloadSpeed !== undefined) setDownloadSpeed(d.downloadSpeed)
        if (d.message) setMessage(d.message)
        if (d.hlsUrl) {
          setHlsUrl(d.hlsUrl)
          setMessage('')
        }
        if (d.status === 'error') {
          setError(d.message || 'An error occurred')
          es.close()
        }
      }

      es.onerror = () => {
        if (activeIdRef.current === id) {
          setError('Lost connection to stream server')
          setStatus('error')
        }
        es.close()
      }
    } catch (err) {
      setStatus('error')
      setError(err.message)
    }
  }, [])

  const stop = useCallback(() => {
    esRef.current?.close()
    esRef.current = null
    if (activeIdRef.current) {
      stopStream(activeIdRef.current)
      activeIdRef.current = null
    }
    setStreamId(null)
    setStatus(null)
    setHlsUrl(null)
    setError(null)
    setMessage('')
    setProgress(0)
    setPeers(0)
    setDownloadSpeed(0)
  }, [])

  return { streamId, status, progress, peers, downloadSpeed, hlsUrl, message, error, start, stop }
}
