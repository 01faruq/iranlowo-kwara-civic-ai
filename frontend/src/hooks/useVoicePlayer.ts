import { useCallback, useEffect, useRef, useState } from 'react'
import { requestSpeechAudio } from '../api/client'
import { attachElementAnalyser, ensurePlaybackContext } from '../audio/analysers'
import type { ManagedAnalyser } from '../audio/analysers'
import { resolveStaticAudioClip } from '../design/audioManifest'
import type { LanguageCode } from '../types/api'

export type PlaybackTier = 'tier1_static' | 'tier2_live' | 'tier3_fallback' | null

export interface ActiveVoiceCaption {
  text: string
  englishGloss: string | null
  speaker?: 'assistant' | 'citizen'
  speakerLabel?: string
}

interface PlayOptions {
  text: string
  language: LanguageCode
  clipId?: string | null
  englishGloss?: string | null
  fallbackAudioUrl?: string | null
  speaker?: 'assistant' | 'citizen'
  speakerLabel?: string
  onEnded?: () => void
}

const LIVE_TTS_TIMEOUT_MS = 6500

/**
 * 3-tier hybrid YarnGPT audio hook:
 * - Tier 1 (Static Local Cache): plays /audio/{yoruba,english,pidgin}/*.mp3 directly (0ms latency)
 * - Tier 2 (Live YarnGPT + Backend LRU Cache): POST /api/tts/speak with strict 4.5s timeout
 * - Tier 3 (Silent Fallback): browser speechSynthesis + synthetic orb wave + live captions
 */
export function useVoicePlayer() {
  const [isLoading, setIsLoading] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null)
  const [playbackTier, setPlaybackTier] = useState<PlaybackTier>(null)
  const [activeCaption, setActiveCaption] = useState<ActiveVoiceCaption | null>(null)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const objectUrlRef = useRef<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const timeoutRef = useRef<number | null>(null)
  const managedRef = useRef<ManagedAnalyser | null>(null)
  const playTokenRef = useRef(0)
  const onEndedRef = useRef<(() => void) | null>(null)

  const clearTimer = () => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
  }

  const consumeEnded = useCallback(() => {
    const cb = onEndedRef.current
    onEndedRef.current = null
    cb?.()
  }, [])

  const stopInternal = useCallback((fireEnded: boolean) => {
    playTokenRef.current += 1
    clearTimer()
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
    setPlaybackTier(null)
    setActiveCaption(null)
    if (fireEnded) {
      consumeEnded()
    } else {
      onEndedRef.current = null
    }
  }, [consumeEnded])

  const stop = useCallback(() => stopInternal(false), [stopInternal])
  const finishNow = useCallback(() => stopInternal(true), [stopInternal])

  useEffect(() => () => stopInternal(false), [stopInternal])

  const speakWithWebSpeech = useCallback(
    (text: string, language: LanguageCode, token: number) => {
      if (playTokenRef.current !== token) return
      setPlaybackTier('tier3_fallback')
      setAnalyser(null)
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setIsLoading(false)
        setIsPlaying(false)
        consumeEnded()
        return
      }
      try {
        window.speechSynthesis.cancel()
        const utterance = new SpeechSynthesisUtterance(text)
        utterance.lang = language === 'yo' ? 'yo-NG' : 'en-NG'
        utterance.rate = 0.95
        utterance.onstart = () => {
          if (playTokenRef.current !== token) return
          setIsLoading(false)
          setIsPlaying(true)
        }
        utterance.onend = () => {
          if (playTokenRef.current !== token) return
          setIsPlaying(false)
          setActiveCaption(null)
          consumeEnded()
        }
        utterance.onerror = () => {
          if (playTokenRef.current !== token) return
          setIsLoading(false)
          setIsPlaying(false)
          consumeEnded()
        }
        window.speechSynthesis.speak(utterance)
        setIsLoading(false)
        setIsPlaying(true)
      } catch {
        setIsLoading(false)
        setIsPlaying(false)
        consumeEnded()
      }
    },
    [consumeEnded],
  )

  const playUrl = useCallback(
    (
      url: string,
      isObjectUrl: boolean,
      tier: PlaybackTier,
      token: number,
      onFail: () => void,
    ) => {
      if (playTokenRef.current !== token) return
      const audio = new Audio(url)
      audioRef.current = audio
      if (isObjectUrl) {
        objectUrlRef.current = url
      }

      const managed = attachElementAnalyser(audio, url)
      managedRef.current = managed
      setAnalyser(managed?.analyser ?? null)
      setPlaybackTier(tier)

      let settled = false
      const cleanup = () => {
        managedRef.current?.close()
        managedRef.current = null
        setAnalyser(null)
        if (isObjectUrl && objectUrlRef.current === url) {
          URL.revokeObjectURL(url)
          objectUrlRef.current = null
        }
        if (audioRef.current === audio) {
          audioRef.current = null
        }
      }

      const failOnce = () => {
        if (settled || playTokenRef.current !== token) return
        settled = true
        cleanup()
        onFail()
      }

      audio.onplay = () => {
        if (playTokenRef.current !== token) return
        setIsLoading(false)
        setIsPlaying(true)
      }
      audio.onended = () => {
        if (playTokenRef.current !== token) return
        settled = true
        cleanup()
        setIsPlaying(false)
        setActiveCaption(null)
        consumeEnded()
      }
      audio.onerror = failOnce
      audio.play().catch(failOnce)
    },
    [consumeEnded],
  )

  const play = useCallback(
    async ({
      text,
      language,
      clipId,
      englishGloss,
      fallbackAudioUrl,
      speaker = 'assistant',
      speakerLabel,
      onEnded,
    }: PlayOptions) => {
      const trimmed = text.trim()
      if (!trimmed) {
        onEnded?.()
        return
      }

      stopInternal(false)
      onEndedRef.current = onEnded ?? null
      const token = playTokenRef.current
      await ensurePlaybackContext()
      if (playTokenRef.current !== token) return

      const manifestEntry = resolveStaticAudioClip(trimmed, language, clipId)
      setActiveCaption({
        text: trimmed,
        englishGloss: englishGloss ?? manifestEntry?.englishGloss ?? null,
        speaker: speaker ?? manifestEntry?.speaker ?? 'assistant',
        speakerLabel,
      })
      setIsLoading(true)

      const runTier2AndTier3 = async () => {
        if (playTokenRef.current !== token) return
        const controller = new AbortController()
        abortRef.current = controller
        clearTimer()
        timeoutRef.current = window.setTimeout(() => {
          controller.abort()
        }, LIVE_TTS_TIMEOUT_MS)

        try {
          const result = await requestSpeechAudio({
            text: trimmed,
            language,
            signal: controller.signal,
          })
          clearTimer()
          if (playTokenRef.current !== token || controller.signal.aborted) return

          if (result.kind === 'audio') {
            const objectUrl = URL.createObjectURL(result.blob)
            playUrl(objectUrl, true, 'tier2_live', token, () => {
              if (fallbackAudioUrl) {
                playUrl(fallbackAudioUrl, false, 'tier1_static', token, () => {
                  speakWithWebSpeech(trimmed, language, token)
                })
              } else {
                speakWithWebSpeech(trimmed, language, token)
              }
            })
            return
          }

          if (fallbackAudioUrl) {
            playUrl(fallbackAudioUrl, false, 'tier1_static', token, () => {
              speakWithWebSpeech(trimmed, language, token)
            })
            return
          }
          speakWithWebSpeech(trimmed, language, token)
        } catch {
          clearTimer()
          if (playTokenRef.current !== token) return
          if (fallbackAudioUrl) {
            playUrl(fallbackAudioUrl, false, 'tier1_static', token, () => {
              speakWithWebSpeech(trimmed, language, token)
            })
            return
          }
          speakWithWebSpeech(trimmed, language, token)
        }
      }

      if (manifestEntry) {
        playUrl(manifestEntry.path, false, 'tier1_static', token, () => {
          void runTier2AndTier3()
        })
        return
      }

      if (fallbackAudioUrl) {
        playUrl(fallbackAudioUrl, false, 'tier1_static', token, () => {
          void runTier2AndTier3()
        })
        return
      }

      await runTier2AndTier3()
    },
    [playUrl, speakWithWebSpeech, stopInternal],
  )

  return {
    isLoading,
    isPlaying,
    analyser,
    playbackTier,
    activeCaption,
    play,
    stop,
    finishNow,
  }
}
