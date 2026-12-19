import { useCallback, useEffect, useRef, useState } from 'react'
import { createStreamAnalyser } from '../audio/analysers'
import type { ManagedAnalyser } from '../audio/analysers'

export type MicRejectReason = 'too_short' | 'silent'
export type RecordingMode = 'tap' | 'hold'

const HOLD_THRESHOLD_MS = 450
const MIN_RECORD_MS = 350
const SILENCE_REJECT_MAX_MS = 2000
const MAX_RECORD_MS = 45_000
const SPEECH_PEAK_THRESHOLD = 0.006

function pickSupportedMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ]
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime))
}

/**
 * MediaRecorder wrapper supporting both Tap-to-Talk and Press-and-Hold (long tap),
 * cancel-without-submit, safe silence/micro-tap detection, max-duration auto-stop,
 * and a live AnalyserNode for the VoiceOrb equalizer. Audio stays strictly in RAM.
 */
export function useMicRecorder(
  onComplete: (blob: Blob) => void,
  onReject?: (reason: MicRejectReason) => void,
) {
  const [isRecording, setIsRecording] = useState(false)
  const [recordingMode, setRecordingMode] = useState<RecordingMode>('tap')
  const [elapsedSec, setElapsedSec] = useState(0)
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null)
  const [error, setError] = useState<string | null>(null)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const streamRef = useRef<MediaStream | null>(null)
  const managedRef = useRef<ManagedAnalyser | null>(null)
  const startingRef = useRef(false)
  const cancelledRef = useRef(false)
  const pendingReleaseRef = useRef(false)
  const pressStartAtRef = useRef<number | null>(null)
  const releaseAtRef = useRef<number | null>(null)
  const recordStartAtRef = useRef<number>(0)
  const peakRef = useRef<number>(0)
  const sampledRunningRef = useRef(false)
  const timerRef = useRef<number | null>(null)
  const rafRef = useRef<number | null>(null)

  const onCompleteRef = useRef(onComplete)
  const onRejectRef = useRef(onReject)

  useEffect(() => {
    onCompleteRef.current = onComplete
    onRejectRef.current = onReject
  }, [onComplete, onReject])

  const clearTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [])

  const release = useCallback(() => {
    clearTimers()
    managedRef.current?.close()
    managedRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    recorderRef.current = null
    setAnalyser(null)
    setElapsedSec(0)
  }, [clearTimers])

  const stop = useCallback(() => {
    const recorder = recorderRef.current
    cancelledRef.current = false
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop()
    }
    setIsRecording(false)
  }, [])

  const cancel = useCallback(() => {
    const recorder = recorderRef.current
    cancelledRef.current = true
    pendingReleaseRef.current = false
    releaseAtRef.current = null
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop()
    } else {
      chunksRef.current = []
      release()
    }
    setIsRecording(false)
  }, [release])

  const start = useCallback(
    async (mode: RecordingMode = 'tap') => {
      if (startingRef.current) return
      const existing = recorderRef.current
      if (existing && existing.state !== 'inactive') return

      setError(null)
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setError('Microphone recording is not supported in this browser. Use text input or Stage Demo.')
        return
      }

      startingRef.current = true
      cancelledRef.current = false
      peakRef.current = 0
      sampledRunningRef.current = false

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        })

        // If the user explicitly cancelled while waiting for permission, release immediately.
        if (cancelledRef.current) {
          stream.getTracks().forEach((track) => track.stop())
          startingRef.current = false
          return
        }

        const preferredMime = pickSupportedMimeType()
        const recorder = preferredMime
          ? new MediaRecorder(stream, { mimeType: preferredMime })
          : new MediaRecorder(stream)

        chunksRef.current = []
        recordStartAtRef.current = Date.now()
        setRecordingMode(mode)
        setElapsedSec(0)

        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) chunksRef.current.push(event.data)
        }
        recorder.onstop = () => {
          const wasCancelled = cancelledRef.current
          const durationMs = Date.now() - recordStartAtRef.current
          const peak = peakRef.current
          const sampledRunning = sampledRunningRef.current
          const blob = new Blob(chunksRef.current, {
            type: recorder.mimeType || preferredMime || 'audio/webm',
          })
          chunksRef.current = []
          release()

          if (wasCancelled) return
          if (durationMs < MIN_RECORD_MS || blob.size === 0) {
            onRejectRef.current?.('too_short')
            return
          }
          // Only reject as silent when AudioContext was actually running AND recording was brief.
          if (sampledRunning && durationMs < SILENCE_REJECT_MAX_MS && peak < SPEECH_PEAK_THRESHOLD) {
            onRejectRef.current?.('silent')
            return
          }
          onCompleteRef.current(blob)
        }

        streamRef.current = stream
        recorderRef.current = recorder
        const managed = createStreamAnalyser(stream)
        managedRef.current = managed
        setAnalyser(managed?.analyser ?? null)

        if (managed?.analyser) {
          const buf = new Uint8Array(managed.analyser.fftSize)
          const monitor = () => {
            const current = managedRef.current
            if (!current) return
            if (current.isRunning()) {
              current.analyser.getByteTimeDomainData(buf)
              let localMax = 0
              for (let i = 0; i < buf.length; i += 1) {
                const amp = Math.abs(buf[i] - 128) / 128
                if (amp > localMax) localMax = amp
              }
              sampledRunningRef.current = true
              if (localMax > peakRef.current) peakRef.current = localMax
            }
            rafRef.current = window.requestAnimationFrame(monitor)
          }
          rafRef.current = window.requestAnimationFrame(monitor)
        }

        timerRef.current = window.setInterval(() => {
          const elapsedMs = Date.now() - recordStartAtRef.current
          setElapsedSec(Math.floor(elapsedMs / 1000))
          if (elapsedMs >= MAX_RECORD_MS) {
            stop()
          }
        }, 250)

        recorder.start(250)
        setIsRecording(true)

        // If user released while getUserMedia was initializing, use the captured release timestamp
        // (never Date.now() post-getUserMedia!) so a quick tap locks into hands-free tap mode.
        if (pendingReleaseRef.current) {
          const startedAt = pressStartAtRef.current
          const releasedAt = releaseAtRef.current
          const heldMs =
            startedAt !== null && releasedAt !== null ? releasedAt - startedAt : 0
          pendingReleaseRef.current = false
          releaseAtRef.current = null
          if (heldMs >= HOLD_THRESHOLD_MS) {
            setRecordingMode('hold')
          } else {
            setRecordingMode('tap')
          }
        }
      } catch {
        release()
        setError('Microphone permission was denied. You can type your request or use Stage Demo.')
      } finally {
        startingRef.current = false
      }
    },
    [release, stop],
  )

  const pressStart = useCallback(() => {
    if (isRecording) {
      // Tapping again while recording stops & sends
      stop()
      return
    }
    pendingReleaseRef.current = false
    releaseAtRef.current = null
    pressStartAtRef.current = Date.now()
    void start('hold')
  }, [isRecording, start, stop])

  const pressEnd = useCallback(() => {
    const now = Date.now()
    if (startingRef.current) {
      releaseAtRef.current = now
      pendingReleaseRef.current = true
      return
    }
    if (!isRecording) return
    const heldMs = pressStartAtRef.current !== null ? now - pressStartAtRef.current : 0
    if (heldMs >= HOLD_THRESHOLD_MS) {
      // Long tap / press-and-hold -> release to send
      stop()
    } else {
      // Quick tap -> keep listening hands-free until user taps "Done speaking"
      setRecordingMode('tap')
    }
  }, [isRecording, stop])

  /**
   * Browser pointercancel handler: if the OS mic permission dialog interrupts a press,
   * lock into hands-free tap mode instead of discarding the recording.
   */
  const pressCancel = useCallback(() => {
    if (startingRef.current) {
      pendingReleaseRef.current = true
      releaseAtRef.current = pressStartAtRef.current
      return
    }
    if (isRecording) {
      setRecordingMode('tap')
    }
  }, [isRecording])

  useEffect(
    () => () => {
      const recorder = recorderRef.current
      cancelledRef.current = true
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null
        recorder.stop()
      }
      release()
    },
    [release],
  )

  return {
    isRecording,
    recordingMode,
    elapsedSec,
    analyser,
    error,
    start,
    stop,
    cancel,
    pressStart,
    pressEnd,
    pressCancel,
  }
}
