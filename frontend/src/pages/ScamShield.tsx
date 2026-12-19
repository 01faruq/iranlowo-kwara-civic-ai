import { Briefcase, FileCheck2, ImagePlus, ShieldAlert, ShieldCheck, X } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { checkScam } from '../api/client'
import { ScamHero } from '../components/ScamHero'
import { ScamVerdict } from '../components/ScamVerdict'
import type { OrbState } from '../components/orb/presets'
import { useCitizenSession } from '../context/CitizenSessionContext'
import { AUDIO_MANIFEST, type AudioClipId } from '../design/audioManifest'
import { ErrorNote, LoadingNote } from '../design/blocks'
import { STAGE_JOURNEYS } from '../design/stageJourneys'
import { Button } from '../design/ui'
import { usePrefersReducedMotion } from '../design/usePrefersReducedMotion'
import { useVoicePlayer } from '../hooks/useVoicePlayer'
import { SHELL_COPY } from '../i18n/copy'
import { SCAM_QUICK_SAMPLES } from '../i18n/strings'
import type { LanguageCode, ScamCheckResponse } from '../types/api'

export function ScamShield({ language }: { language: LanguageCode }) {
  const {
    recordScamResult,
    setActiveTab,
    stageDemo,
    clearDemoCommand,
    notifyDemoBeatDone,
  } = useCitizenSession()

  const [messageText, setMessageText] = useState('')
  const [flyerImage, setFlyerImage] = useState<File | null>(null)
  const [result, setResult] = useState<ScamCheckResponse | null>(null)
  const [verdictNonce, setVerdictNonce] = useState(0)
  const [shaking, setShaking] = useState(false)
  const [loadingStage, setLoadingStage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const voice = useVoicePlayer()
  const reducedMotion = usePrefersReducedMotion()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const copy = SHELL_COPY[language].scam

  const orbState: OrbState = loadingStage
    ? 'thinking'
    : result?.verdict === 'SCAM_HIGH_RISK'
      ? 'verdict_scam'
      : result?.verdict === 'VERIFIED_OFFICIAL'
        ? 'verdict_verified'
        : 'idle'

  const clearFlyer = () => {
    setFlyerImage(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const playWarningForResult = (
    data: ScamCheckResponse,
    overrideClipId?: AudioClipId,
    activeLanguage: LanguageCode = language,
    onEnded?: () => void,
  ) => {
    const defaultYoScam = activeLanguage === 'yo' && data.verdict === 'SCAM_HIGH_RISK'
    const resolvedClipId: AudioClipId | null =
      overrideClipId ?? (defaultYoScam ? '05_scam_danger_yo' : null)
    const clip = resolvedClipId ? AUDIO_MANIFEST[resolvedClipId] : null
    void voice.play({
      text: clip ? clip.text : data.localized_warning,
      language: activeLanguage,
      clipId: resolvedClipId,
      englishGloss: data.english_gloss ?? clip?.englishGloss ?? null,
      fallbackAudioUrl:
        data.audio_url ?? (defaultYoScam ? '/audio/scam_alert_yo.mp3' : null),
      onEnded,
    })
  }

  const runCheck = async (
    overrideText?: string,
    ignoreFlyer = false,
    autoSpeak = false,
    overrideClipId?: AudioClipId,
    activeLanguage: LanguageCode = language,
    onSpeechDone?: () => void,
  ) => {
    const textToAnalyze = overrideText ?? messageText
    const activeFlyer = ignoreFlyer ? null : flyerImage
    if (!textToAnalyze.trim() && !activeFlyer) {
      setError(copy.emptyError)
      onSpeechDone?.()
      return
    }
    voice.stop()
    setError(null)
    setShaking(false)
    setLoadingStage(copy.loadingStage)
    try {
      const data = await checkScam({
        messageText: textToAnalyze,
        language: activeLanguage,
        flyerImage: activeFlyer,
      })
      setResult(data)
      recordScamResult(data)
      setVerdictNonce((n) => n + 1)
      if (data.verdict === 'SCAM_HIGH_RISK') {
        if (!reducedMotion) {
          setShaking(true)
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate([80, 40, 80])
          }
        }
      }
      if (autoSpeak) {
        playWarningForResult(data, overrideClipId, activeLanguage, onSpeechDone)
      } else {
        onSpeechDone?.()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.fallbackError)
      onSpeechDone?.()
    } finally {
      setLoadingStage(null)
    }
  }

  // Execute any StageJourney command targeting Scam Shield (StrictMode-safe).
  const handledCmdId = useRef<number | null>(null)
  useEffect(() => {
    const cmd = stageDemo.command
    if (!cmd || cmd.id === handledCmdId.current) return
    const journey = STAGE_JOURNEYS[cmd.personaId]
    const beat = journey.beats[cmd.beatIndex]
    if (!beat || beat.targetTab !== 'scam-shield' || beat.actionKind !== 'scam_check' || !beat.scamText) {
      return
    }
    const scamText = beat.scamText
    const timer = window.setTimeout(() => {
      if (handledCmdId.current === cmd.id) return
      handledCmdId.current = cmd.id
      clearDemoCommand(cmd.id)
      setMessageText(scamText)
      clearFlyer()
      void runCheck(
        scamText,
        true,
        true,
        beat.replyClipId,
        journey.language,
        () => notifyDemoBeatDone(cmd.id),
      )
    }, 0)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageDemo.command])

  const loadSample = (sample: string) => {
    setMessageText(sample)
    clearFlyer()
    void runCheck(sample, true, false)
  }

  const playWarning = () => {
    if (!result) return
    if (voice.isPlaying) {
      voice.stop()
      return
    }
    playWarningForResult(result)
  }

  return (
    <section aria-label="Fake Grant and WhatsApp Scam Shield" className="space-y-3.5">
      <ScamHero
        language={language}
        orbState={orbState}
        shaking={shaking}
        onShakeDone={() => setShaking(false)}
        isVerified={!loadingStage && result?.verdict === 'VERIFIED_OFFICIAL'}
      />

      {/* Unified Daylight/Night glass input card */}
      <div className="rounded-4xl border border-line/80 bg-surface/75 p-4 shadow-float backdrop-blur-xl sm:p-5">
        <label htmlFor="scam-message-textarea" className="sr-only">
          {copy.textareaLabel}
        </label>
        <textarea
          id="scam-message-textarea"
          rows={3}
          value={messageText}
          onChange={(e) => setMessageText(e.target.value)}
          placeholder={copy.textareaPlaceholder}
          aria-label={copy.textareaLabel}
          className="w-full rounded-2xl border border-line/80 bg-canvas/55 p-3.5 text-base font-medium text-ink backdrop-blur-md transition-[border-color,box-shadow] placeholder:text-ink-soft focus:border-brand focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--brand)_22%,transparent)] focus:outline-none sm:p-4"
        />

        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label={copy.uploadFlyer}
            onChange={(e) => setFlyerImage(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label={copy.uploadFlyer}
            className="inline-flex min-h-[56px] items-center gap-2 rounded-full border border-line bg-canvas/70 px-5 text-sm font-bold text-ink backdrop-blur-md transition-colors hover:bg-sand sm:text-base"
          >
            <ImagePlus className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
            <span>{copy.uploadFlyer}</span>
          </button>

          {flyerImage && (
            <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-sand/85 px-3 py-2 text-sm font-bold text-ink">
              <span className="truncate">{flyerImage.name}</span>
              <button
                type="button"
                onClick={clearFlyer}
                aria-label={copy.removeFlyer}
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
          aria-label={copy.verifyCta}
          className="mt-3.5 w-full text-lg"
        >
          <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{loadingStage ? copy.verifyingCta : copy.verifyCta}</span>
        </Button>
      </div>

      {/* Sleek horizontal Quick Test chip row for 1-tap stage demos */}
      <div className="space-y-1.5">
        <p className="px-1 text-[11px] font-extrabold uppercase tracking-wider text-ink-soft">
          {copy.quickTestLabel}
        </p>
        <div
          className="flex items-center gap-2 overflow-x-auto no-scrollbar"
          role="group"
          aria-label={copy.quickTestLabel}
        >
          <button
            type="button"
            onClick={() => loadSample(SCAM_QUICK_SAMPLES.fakeNgCares)}
            disabled={Boolean(loadingStage)}
            aria-label="Load Fake NG-CARES Link test message"
            className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full border border-[#991B1B]/60 bg-[#FEE2E2]/85 px-3.5 text-xs font-extrabold text-[#991B1B] backdrop-blur-md transition-transform hover:bg-[#FEE2E2] active:scale-95 disabled:opacity-50"
          >
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.quickFakeLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => loadSample(SCAM_QUICK_SAMPLES.officialKwassip)}
            disabled={Boolean(loadingStage)}
            aria-label="Load Official KWASSIP Link test message"
            className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full border border-[#065F46]/60 bg-[#D1FAE5]/85 px-3.5 text-xs font-extrabold text-[#065F46] backdrop-blur-md transition-transform hover:bg-[#D1FAE5] active:scale-95 disabled:opacity-50"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.quickOfficialLabel}</span>
          </button>
        </div>
      </div>

      {loadingStage && <LoadingNote stage={loadingStage} />}
      {error && <ErrorNote message={error} />}

      <AnimatePresence mode="wait">
        {result && (
          <div key={`${verdictNonce}-${result.verdict}`} className="space-y-3">
            <ScamVerdict
              result={result}
              language={language}
              isVoiceLoading={voice.isLoading}
              isSpeaking={voice.isPlaying}
              onPlay={playWarning}
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('doc-check')}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full border border-brand/45 bg-surface/85 px-4 text-xs font-extrabold text-brand"
              >
                <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Next: Pre-check Docs</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('my-pack')}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full bg-brand px-4 text-xs font-extrabold text-on-brand"
              >
                <Briefcase className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Open My Pack</span>
              </button>
            </div>
          </div>
        )}
      </AnimatePresence>
    </section>
  )
}
