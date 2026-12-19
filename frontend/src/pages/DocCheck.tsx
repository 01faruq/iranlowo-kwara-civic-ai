import { Briefcase, Camera, Lock, Sparkles, Target } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { verifyDocuments } from '../api/client'
import { DocResult } from '../components/DocResult'
import { DocUploadZone } from '../components/DocUploadZone'
import { useCitizenSession } from '../context/CitizenSessionContext'
import { AUDIO_MANIFEST, type AudioClipId } from '../design/audioManifest'
import {
  ErrorNote,
  LoadingNote,
  PageIntro,
  Surface,
  inputClass,
  labelClass,
} from '../design/blocks'
import { STAGE_JOURNEYS } from '../design/stageJourneys'
import { Button } from '../design/ui'
import { useVoicePlayer } from '../hooks/useVoicePlayer'
import { SHELL_COPY } from '../i18n/copy'
import type { DocumentVerifyResponse, LanguageCode } from '../types/api'
import {
  createSyntheticBlurryStallPhoto,
  createSyntheticClearStallPhoto,
  createSyntheticMismatchDemoFiles,
} from '../utils/syntheticDocs'

const TARGET_PROGRAMS = [
  { id: 'kwara_ng_cares_2', label: 'Kwara NG-CARES 2.0 Nano / MSME Grant (kwara_ng_cares_2)' },
  { id: 'kwara_bursary_2026', label: 'Kwara State Bursary Award (kwara_bursary_2026)' },
]

export function DocCheck({ language }: { language: LanguageCode }) {
  const {
    selectedProgramId,
    recordDocCheckResult,
    setActiveTab,
    stageDemo,
    clearDemoCommand,
    notifyDemoBeatDone,
  } = useCitizenSession()
  const [programId, setProgramId] = useState(
    selectedProgramId === 'kwara_bursary_2026' ? 'kwara_bursary_2026' : 'kwara_ng_cares_2',
  )
  const [files, setFiles] = useState<File[]>([])
  const [result, setResult] = useState<DocumentVerifyResponse | null>(null)
  const [loadingStage, setLoadingStage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const voice = useVoicePlayer()
  const copy = SHELL_COPY[language].doc

  const playGuidanceForResult = (
    res: DocumentVerifyResponse,
    overrideClipId?: AudioClipId,
    activeLanguage: LanguageCode = language,
    onEnded?: () => void,
  ) => {
    const isBlurryOrDark = res.overall_status === 'UNREADABLE_RETAKE'
    const isReady = res.overall_status === 'READY'
    const clipId: AudioClipId | null =
      overrideClipId ??
      (activeLanguage === 'yo'
        ? isBlurryOrDark
          ? '06_doc_blurry_yo'
          : isReady
            ? '07_doc_clear_yo'
            : null
        : null)
    const clip = clipId ? AUDIO_MANIFEST[clipId] : null
    void voice.play({
      text: clip ? clip.text : res.localized_guidance,
      language: activeLanguage,
      clipId,
      englishGloss: res.english_gloss ?? clip?.englishGloss ?? null,
      onEnded,
    })
  }

  const addFiles = (incoming: FileList | File[]) => {
    const arr = Array.from(incoming).filter((file) => file.type.startsWith('image/'))
    if (arr.length === 0) {
      setError('Please upload image files (PNG, JPG, WebP) only.')
      return
    }
    setError(null)
    setFiles((prev) => [...prev, ...arr].slice(0, 3))
  }

  const runVerification = async (
    targetProgramId: string,
    targetFiles: File[],
    autoSpeak = false,
    overrideClipId?: AudioClipId,
    activeLanguage: LanguageCode = language,
    onSpeechDone?: () => void,
  ) => {
    if (targetFiles.length === 0) {
      setError('Upload 1 to 3 document photos or tap a synthetic demo button below.')
      onSpeechDone?.()
      return
    }
    voice.stop()
    setError(null)
    setLoadingStage('Running in-memory OpenCV sharpness check & cross-document name audit...')
    try {
      const res = await verifyDocuments({
        programId: targetProgramId,
        language: activeLanguage,
        files: targetFiles,
      })
      setResult(res)
      recordDocCheckResult(res)
      if (autoSpeak) {
        playGuidanceForResult(res, overrideClipId, activeLanguage, onSpeechDone)
      } else {
        onSpeechDone?.()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document verification failed.')
      onSpeechDone?.()
    } finally {
      setLoadingStage(null)
    }
  }

  const runBlurryStallDemo = async (
    autoSpeak = false,
    overrideClipId?: AudioClipId,
    activeLanguage: LanguageCode = language,
    onSpeechDone?: () => void,
  ) => {
    setError(null)
    setLoadingStage('Generating blurry Oja Oba stall photo in memory...')
    try {
      const file = await createSyntheticBlurryStallPhoto()
      setProgramId('kwara_ng_cares_2')
      setFiles([file])
      await runVerification(
        'kwara_ng_cares_2',
        [file],
        autoSpeak,
        overrideClipId,
        activeLanguage,
        onSpeechDone,
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run blurry stall photo test.')
      setLoadingStage(null)
      onSpeechDone?.()
    }
  }

  const runClearStallDemo = async (
    autoSpeak = false,
    overrideClipId?: AudioClipId,
    activeLanguage: LanguageCode = language,
    onSpeechDone?: () => void,
  ) => {
    setError(null)
    setLoadingStage('Generating clear daylight Oja Oba stall photo in memory...')
    try {
      const file = await createSyntheticClearStallPhoto()
      setProgramId('kwara_ng_cares_2')
      setFiles([file])
      await runVerification(
        'kwara_ng_cares_2',
        [file],
        autoSpeak,
        overrideClipId,
        activeLanguage,
        onSpeechDone,
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run clear stall photo test.')
      setLoadingStage(null)
      onSpeechDone?.()
    }
  }

  const runSyntheticDemo = async (
    autoSpeak = false,
    overrideClipId?: AudioClipId,
    activeLanguage: LanguageCode = language,
    onSpeechDone?: () => void,
  ) => {
    setError(null)
    setLoadingStage('Generating synthetic Admission Letter & mismatched Student ID in memory...')
    try {
      const demoFiles = await createSyntheticMismatchDemoFiles()
      setProgramId('kwara_bursary_2026')
      setFiles(demoFiles)
      await runVerification(
        'kwara_bursary_2026',
        demoFiles,
        autoSpeak,
        overrideClipId,
        activeLanguage,
        onSpeechDone,
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run synthetic mismatch demo.')
      setLoadingStage(null)
      onSpeechDone?.()
    }
  }

  // Execute any StageJourney command targeting Doc Check (StrictMode-safe).
  const handledCmdId = useRef<number | null>(null)
  useEffect(() => {
    const cmd = stageDemo.command
    if (!cmd || cmd.id === handledCmdId.current) return
    const journey = STAGE_JOURNEYS[cmd.personaId]
    const beat = journey.beats[cmd.beatIndex]
    if (!beat || beat.targetTab !== 'doc-check') return

    const timer = window.setTimeout(() => {
      if (handledCmdId.current === cmd.id) return
      handledCmdId.current = cmd.id
      clearDemoCommand(cmd.id)
      const done = () => notifyDemoBeatDone(cmd.id)
      if (beat.actionKind === 'doc_blurry_stall') {
        void runBlurryStallDemo(true, beat.replyClipId, journey.language, done)
      } else if (beat.actionKind === 'doc_clear_stall') {
        void runClearStallDemo(true, beat.replyClipId, journey.language, done)
      } else if (beat.actionKind === 'doc_mismatch_bursary') {
        void runSyntheticDemo(true, beat.replyClipId, journey.language, done)
      }
    }, 0)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageDemo.command])

  return (
    <section aria-label="Pre-Submission Document Checker" className="space-y-4">
      <PageIntro title={copy.title} subtitle={copy.subtitle} />

      <div
        className="flex items-center gap-3 rounded-3xl border border-[#065F46]/40 bg-[#D1FAE5]/85 p-3.5 text-sm font-bold text-[#065F46] backdrop-blur-md"
        role="note"
        aria-label="Privacy guarantee"
      >
        <Lock className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span>Checked in memory only · 0 bytes saved. Photos are discarded immediately.</span>
      </div>

      <Surface>
        <label htmlFor="doc-program-select" className={labelClass}>
          Step 1: Choose Target Kwara Scheme
        </label>
        <select
          id="doc-program-select"
          value={programId}
          onChange={(e) => setProgramId(e.target.value)}
          aria-label="Choose Target Kwara Scheme"
          className={`mt-2 ${inputClass}`}
        >
          {TARGET_PROGRAMS.map((prog) => (
            <option key={prog.id} value={prog.id}>
              {prog.label}
            </option>
          ))}
        </select>

        <div className="mt-5 space-y-2">
          <span className={labelClass}>Step 2: Upload 1–3 Document Images</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void runBlurryStallDemo(false)}
              disabled={Boolean(loadingStage)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#991B1B]/50 bg-[#FEE2E2]/85 px-3.5 text-xs font-extrabold text-[#991B1B] disabled:opacity-60"
            >
              <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Blurry Stall Photo</span>
            </button>
            <button
              type="button"
              onClick={() => void runClearStallDemo(false)}
              disabled={Boolean(loadingStage)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#065F46]/50 bg-[#D1FAE5]/90 px-3.5 text-xs font-extrabold text-[#065F46] disabled:opacity-60"
            >
              <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Clear Stall Photo</span>
            </button>
            <button
              type="button"
              onClick={() => void runSyntheticDemo()}
              disabled={Boolean(loadingStage)}
              aria-label="Load Synthetic Mismatch Demo with Admission Letter and Student ID"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#92400E]/60 bg-[#FEF3C7] px-3.5 text-xs font-extrabold text-[#92400E] disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Synthetic Mismatch Demo</span>
            </button>
          </div>
        </div>

        <DocUploadZone
          files={files}
          onAdd={addFiles}
          onRemove={(index) => setFiles((prev) => prev.filter((_, idx) => idx !== index))}
        />

        <Button
          type="button"
          onClick={() => void runVerification(programId, files, false)}
          disabled={Boolean(loadingStage) || files.length === 0}
          aria-label="Verify selected documents now"
          className="mt-5 w-full text-lg"
        >
          Verify Documents Now
        </Button>
      </Surface>

      {loadingStage && <LoadingNote stage={loadingStage} />}
      {error && <ErrorNote message={error} />}
      {result && (
        <div className="space-y-3">
          <DocResult
            result={result}
            language={language}
            isVoiceLoading={voice.isLoading}
            isSpeaking={voice.isPlaying}
            onPlayGuidance={() => {
              if (voice.isPlaying) voice.stop()
              else playGuidanceForResult(result)
            }}
          />
          {result.overall_status === 'READY' && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('find-help')}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-full border border-brand/45 bg-surface/85 px-4 text-xs font-extrabold text-brand"
              >
                <Target className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Add Business Goal</span>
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
          )}
        </div>
      )}
    </section>
  )
}
