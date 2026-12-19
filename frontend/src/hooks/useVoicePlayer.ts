import { useCallback, useEffect, useRef, useState } from 'react'
import { requestSpeechAudio } from '../api/client'
import { attachElementAnalyser, ensurePlaybackContext } from '../audio/analysers'
import type { ManagedAnalyser } from '../audio/analysers'
import type { LanguageCode } from '../types/api'

interface PlayOptions {
  text: string
  language: LanguageCode
  fallbackAudioUrl?: string | null
}

/**
 * Clean 3-tier voice player hook:
 * 1) Calls POST /api/tts/speak (YarnGPT live / RAM cache / static MP3)
 * 2) Falls back to static public audio URL if provided
 * 3) Falls back to browser window.speechSynthesis
 */
export function useVoicePlayer() {
  const [isLoading, setIsLoading] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  // Live FFT tap on the playing <audio> (null for speechSynthesis fallback).
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const objectUrlRef = useRef<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const managedRef = useRef<ManagedAnalyser | null>(null)

  const stop = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null

    managedRef.current?.close()
    managedRef.current = null
    setAnalyser(null)

    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.src = ''
      audioRef.current = null
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setIsLoading(false)
    setIsPlaying(false)
  }, [])

  useEffect(() => stop, [stop])

  const speakWithWebSpeech = useCallback((text: string, language: LanguageCode) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setIsPlaying(false)
      return
    }
    try {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = language === 'yo' ? 'yo-NG' : 'en-NG'
      utterance.rate = 0.95
      utterance.onstart = () => setIsPlaying(true)
      utterance.onend = () => setIsPlaying(false)
      utterance.onerror = () => setIsPlaying(false)
      window.speechSynthesis.speak(utterance)
    } catch {
      setIsPlaying(false)
    }
  }, [])

  const playUrl = useCallback(
    (url: string, isObjectUrl: boolean, fallbackText: string, language: LanguageCode) => {
      const audio = new Audio(url)
      audioRef.current = audio
      if (isObjectUrl) {
        objectUrlRef.current = url
      }

      // Tap playback for the VoiceOrb spectrum (same-origin / blob only; audible).
      const managed = attachElementAnalyser(audio, url)
      managedRef.current = managed
      setAnalyser(managed?.analyser ?? null)

      const cleanup = () => {
        if (isObjectUrl && objectUrlRef.current === url) {
          URL.revokeObjectURL(url)
          objectUrlRef.current = null
        }
        if (audioRef.current === audio) {
          audioRef.current = null
        }
      }

      audio.onplay = () => {
        setIsLoading(false)
        setIsPlaying(true)
      }
      audio.onended = () => {
        cleanup()
        setIsPlaying(false)
      }
      audio.onerror = () => {
        cleanup()
        setIsLoading(false)
        speakWithWebSpeech(fallbackText, language)
      }

      audio.play().catch(() => {
        cleanup()
        setIsLoading(false)
        speakWithWebSpeech(fallbackText, language)
      })
    },
    [speakWithWebSpeech],
  )

  const play = useCallback(
    async ({ text, language, fallbackAudioUrl }: PlayOptions) => {
      const trimmed = text.trim()
      if (!trimmed) return

      stop()
      ensurePlaybackContext() // must run inside the user gesture
      setIsLoading(true)

      const controller = new AbortController()
      abortRef.current = controller

      try {
        const result = await requestSpeechAudio({
          text: trimmed,
          language,
          signal: controller.signal,
        })
        if (controller.signal.aborted) return

        if (result.kind === 'audio') {
          const objectUrl = URL.createObjectURL(result.blob)
          playUrl(objectUrl, true, trimmed, language)
          return
        }

        setIsLoading(false)
        if (fallbackAudioUrl) {
          playUrl(fallbackAudioUrl, false, trimmed, language)
          return
        }
        speakWithWebSpeech(trimmed, language)
      } catch {
        if (controller.signal.aborted) return
        setIsLoading(false)
        if (fallbackAudioUrl) {
          playUrl(fallbackAudioUrl, false, trimmed, language)
          return
        }
        speakWithWebSpeech(trimmed, language)
      }
    },
    [playUrl, speakWithWebSpeech, stop],
  )

  return { isLoading, isPlaying, analyser, play, stop }
}
