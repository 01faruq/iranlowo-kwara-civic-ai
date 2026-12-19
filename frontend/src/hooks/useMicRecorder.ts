import { useCallback, useEffect, useRef, useState } from 'react'
import { createStreamAnalyser } from '../audio/analysers'
import type { ManagedAnalyser } from '../audio/analysers'

/**
 * MediaRecorder wrapper that also exposes a live AnalyserNode (for the
 * VoiceOrb equalizer). Audio chunks live in RAM only and are handed to
 * `onComplete` as a Blob; nothing is persisted.
 */
export function useMicRecorder(onComplete: (blob: Blob) => void) {
  const [isRecording, setIsRecording] = useState(false)
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null)
  const [error, setError] = useState<string | null>(null)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const streamRef = useRef<MediaStream | null>(null)
  const managedRef = useRef<ManagedAnalyser | null>(null)
  const onCompleteRef = useRef(onComplete)

  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  const release = useCallback(() => {
    managedRef.current?.close()
    managedRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setAnalyser(null)
  }, [])

  const stop = useCallback(() => {
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') recorder.stop()
    setIsRecording(false)
  }, [])

  const start = useCallback(async () => {
    setError(null)
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('Microphone recording is not supported in this browser. Use text input or Stage Demo.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      chunksRef.current = []

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        chunksRef.current = []
        release()
        if (blob.size > 0) onCompleteRef.current(blob)
      }

      streamRef.current = stream
      recorderRef.current = recorder
      const managed = createStreamAnalyser(stream)
      managedRef.current = managed
      setAnalyser(managed?.analyser ?? null)
      recorder.start()
      setIsRecording(true)
    } catch {
      release()
      setError('Microphone permission was denied. You can type your request or use Stage Demo.')
    }
  }, [release])

  useEffect(
    () => () => {
      const recorder = recorderRef.current
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null
        recorder.stop()
      }
      release()
    },
    [release],
  )

  return { isRecording, analyser, error, start, stop }
}
