import type { LanguageCode } from '../types/api'

/**
 * Play server-provided audio URL when available, with resilient browser
 * Web Speech API fallback so voice buttons always respond gracefully.
 */
export function playAudioOrSpeech(options: {
  audioUrl?: string | null
  fallbackText: string
  language: LanguageCode
  onStart?: () => void
  onEnd?: () => void
}): void {
  const { audioUrl, fallbackText, language, onStart, onEnd } = options

  const speakFallback = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onEnd?.()
      return
    }
    try {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(fallbackText)
      utterance.lang = language === 'yo' ? 'yo-NG' : 'en-NG'
      utterance.rate = 0.95
      utterance.onstart = () => onStart?.()
      utterance.onend = () => onEnd?.()
      utterance.onerror = () => onEnd?.()
      window.speechSynthesis.speak(utterance)
    } catch {
      onEnd?.()
    }
  }

  if (audioUrl) {
    const audio = new Audio(audioUrl)
    audio.onplay = () => onStart?.()
    audio.onended = () => onEnd?.()
    audio.onerror = () => speakFallback()
    audio.play().catch(() => speakFallback())
    return
  }

  speakFallback()
}
