import { ImagePlus, ShieldCheck, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { checkScam } from '../api/client'
import { ScamVerdict } from '../components/ScamVerdict'
import {
  ErrorNote,
  LoadingNote,
  PageIntro,
  Surface,
  labelClass,
  textareaClass,
} from '../design/blocks'
import { Button } from '../design/ui'
import { useVoicePlayer } from '../hooks/useVoicePlayer'
import { SHELL_COPY } from '../i18n/copy'
import { SCAM_QUICK_SAMPLES } from '../i18n/strings'
import type { LanguageCode, ScamCheckResponse } from '../types/api'

const SAMPLE_BASE = 'min-h-[56px] flex-1 rounded-full border-2 px-4 text-sm font-extrabold disabled:opacity-60'

export function ScamShield({ language }: { language: LanguageCode }) {
  const [messageText, setMessageText] = useState('')
  const [flyerImage, setFlyerImage] = useState<File | null>(null)
  const [result, setResult] = useState<ScamCheckResponse | null>(null)
  const [loadingStage, setLoadingStage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const voice = useVoicePlayer()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const copy = SHELL_COPY[language].scam

  const runCheck = async (overrideText?: string) => {
    const textToAnalyze = overrideText ?? messageText
    if (!textToAnalyze.trim() && !flyerImage) {
      setError('Paste a WhatsApp message/link or upload a flyer screenshot first.')
      return
    }
    setError(null)
    setLoadingStage('Checking domain allowlist & deterministic fraud rules...')
    try {
      setResult(await checkScam({ messageText: textToAnalyze, language, flyerImage }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify message right now.')
    } finally {
      setLoadingStage(null)
    }
  }

  const loadSample = (sample: string) => {
    setMessageText(sample)
    setFlyerImage(null)
    void runCheck(sample)
  }

  const playWarning = () => {
    if (!result) return
    if (voice.isPlaying) {
      voice.stop()
      return
    }
    void voice.play({
      text: result.localized_warning,
      language,
      fallbackAudioUrl:
        result.audio_url ??
        (language === 'yo' && result.verdict === 'SCAM_HIGH_RISK' ? '/audio/scam_alert_yo.mp3' : null),
    })
  }

  return (
    <section aria-label="Fake Grant and WhatsApp Scam Shield" className="space-y-5">
      <PageIntro title={copy.title} subtitle={copy.subtitle} />

      <Surface>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => loadSample(SCAM_QUICK_SAMPLES.fakeNgCares)}
            disabled={Boolean(loadingStage)}
            aria-label="Load Fake NG-CARES Link test message"
            className={`${SAMPLE_BASE} border-[#991B1B] bg-[#FEE2E2] text-[#991B1B]`}
          >
            Load Fake NG-CARES Link
          </button>
          <button
            type="button"
            onClick={() => loadSample(SCAM_QUICK_SAMPLES.officialKwassip)}
            disabled={Boolean(loadingStage)}
            aria-label="Load Official KWASSIP Link test message"
            className={`${SAMPLE_BASE} border-[#065F46] bg-[#D1FAE5] text-[#065F46]`}
          >
            Load Official KWASSIP Link
          </button>
        </div>

        <label htmlFor="scam-message-textarea" className={`mt-5 ${labelClass}`}>
          Paste any WhatsApp grant message or link
        </label>
        <textarea
          id="scam-message-textarea"
          rows={4}
          value={messageText}
          onChange={(e) => setMessageText(e.target.value)}
          placeholder="Example: URGENT KWARA NG-CARES ₦50,000! Pay ₦2,500 form fee at http://..."
          aria-label="Paste any WhatsApp grant message or link"
          className={`mt-2 ${textareaClass}`}
        />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="Upload flyer screenshot image"
            onChange={(e) => setFlyerImage(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Upload Flyer Screenshot"
            className="inline-flex min-h-[56px] items-center gap-2 rounded-full border border-line bg-canvas px-5 text-base font-bold text-ink hover:bg-sand"
          >
            <ImagePlus className="h-5 w-5" aria-hidden="true" />
            <span>Upload Flyer Screenshot</span>
          </button>
          {flyerImage && (
            <span className="inline-flex max-w-full items-center gap-2 rounded-full bg-sand px-3 py-2 text-sm font-bold text-ink">
              <span className="truncate">{flyerImage.name}</span>
              <button
                type="button"
                onClick={() => setFlyerImage(null)}
                aria-label="Remove uploaded flyer screenshot"
                className="rounded-full p-0.5 hover:bg-line"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </span>
          )}
        </div>

        <Button
          type="button"
          onClick={() => void runCheck()}
          disabled={Boolean(loadingStage)}
          aria-label="Verify Safety Now"
          className="mt-4 w-full text-lg"
        >
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          Verify Safety Now
        </Button>
      </Surface>

      {loadingStage && <LoadingNote stage={loadingStage} />}
      {error && <ErrorNote message={error} />}
      {result && (
        <ScamVerdict
          result={result}
          language={language}
          isVoiceLoading={voice.isLoading}
          isSpeaking={voice.isPlaying}
          onPlay={playWarning}
        />
      )}
    </section>
  )
}
