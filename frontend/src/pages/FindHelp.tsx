import { useEffect, useRef } from 'react'
import { Composer } from '../components/Composer'
import { FollowUpCard } from '../components/FollowUpCard'
import { HeroOrb } from '../components/HeroOrb'
import type { DemoPersonaKey } from '../components/JudgeDrawer'
import type { OrbState } from '../components/orb/presets'
import { ResultsSection } from '../components/ResultsSection'
import { VoiceStage } from '../components/VoiceStage'
import { ErrorNote } from '../design/blocks'
import { useIntake } from '../hooks/useIntake'
import { useMicRecorder } from '../hooks/useMicRecorder'
import { useVoicePlayer } from '../hooks/useVoicePlayer'
import { DEMO_PERSONAS } from '../i18n/strings'
import type { LanguageCode, Program } from '../types/api'

interface FindHelpProps {
  language: LanguageCode
  onLanguageChange: (lang: LanguageCode) => void
  programs: Program[]
  sessionId: string
  onSessionIdChange: (sessionId: string) => void
  oralStory: string
  onOralStoryChange: (story: string) => void
  onPreparePack: (programId: string, story: string, sessionId: string) => void
  onOpenDocCheck: () => void
  /** Persona chosen in the Judge drawer; `nonce` makes repeat picks fire again. */
  demoRequest: { key: DemoPersonaKey; nonce: number } | null
}

export function FindHelp({
  language,
  onLanguageChange,
  programs,
  sessionId,
  onSessionIdChange,
  oralStory,
  onOralStoryChange,
  onPreparePack,
  onOpenDocCheck,
  demoRequest,
}: FindHelpProps) {
  const intake = useIntake({ oralStory, onOralStoryChange })
  const voice = useVoicePlayer()
  const { response, loadingStage } = intake

  const mic = useMicRecorder((audioBlob) => {
    void intake.run({ activeSessionId: sessionId, activeLanguage: language, audioBlob })
  })

  const agencyById = new Map(programs.map((p) => [p.id, p.agency]))
  const busy = Boolean(loadingStage)

  const handleReset = () => {
    voice.stop()
    onSessionIdChange(`sess_${Date.now()}`)
    onOralStoryChange('')
    intake.clear()
  }

  const handleMicTap = () => {
    voice.stop()
    if (mic.isRecording) mic.stop()
    else void mic.start()
  }

  // Run a synthetic persona exactly once per drawer pick (nonce-guarded).
  const handledNonce = useRef(0)
  useEffect(() => {
    if (!demoRequest || demoRequest.nonce === handledNonce.current) return
    handledNonce.current = demoRequest.nonce
    const persona = DEMO_PERSONAS[demoRequest.key]
    const freshSession = `${persona.sessionId}_${Date.now()}`
    onSessionIdChange(freshSession)
    onLanguageChange(persona.language)
    onOralStoryChange(persona.text)
    void intake.run({
      activeSessionId: freshSession,
      activeLanguage: persona.language,
      text: persona.text,
      appendToStory: false,
    })
    // intake.run is intentionally excluded: it is re-created every render and the
    // nonce guard above already makes this effect fire exactly once per pick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoRequest])

  const handlePlayQuestion = () => {
    if (!response?.next_question_localized) return
    if (voice.isPlaying) {
      voice.stop()
      return
    }
    void voice.play({
      text: response.next_question_localized,
      language,
      fallbackAudioUrl: response.audio_url,
    })
  }

  // ---- Orb state machine: listening > thinking > speaking > idle ----
  const orbState: OrbState = mic.isRecording
    ? 'listening'
    : busy
      ? 'thinking'
      : voice.isPlaying || voice.isLoading
        ? 'speaking'
        : 'idle'
  const orbAnalyser = mic.isRecording ? mic.analyser : voice.isPlaying ? voice.analyser : null
  const caption =
    orbState === 'listening'
      ? 'I am listening… tell me your trade or need.'
      : orbState === 'thinking'
        ? (loadingStage ?? 'Checking…')
        : (response?.next_question_localized ?? 'Speaking…')
  const shownError = intake.error ?? mic.error

  return (
    <div className="space-y-6">
      <HeroOrb language={language} state={orbState} disabled={busy} onTap={handleMicTap} />

      <Composer
        language={language}
        disabled={busy}
        onOpenDocCheck={onOpenDocCheck}
        onSubmitText={(text) =>
          void intake.run({ activeSessionId: sessionId, activeLanguage: language, text })
        }
      />

      {shownError && <ErrorNote message={shownError} />}

      {response?.status === 'NEEDS_MORE_INFO' && (
        <FollowUpCard
          response={response}
          language={language}
          busy={busy}
          isVoiceLoading={voice.isLoading}
          isSpeaking={voice.isPlaying}
          onPlay={handlePlayQuestion}
          onReset={handleReset}
          onQuickReply={(reply) =>
            void intake.run({ activeSessionId: sessionId, activeLanguage: language, text: reply })
          }
        />
      )}

      {response?.status === 'COMPLETE' && (
        <ResultsSection
          response={response}
          agencyById={agencyById}
          oralStory={oralStory}
          onReset={handleReset}
          onPreparePack={onPreparePack}
        />
      )}

      <VoiceStage
        open={orbState !== 'idle'}
        state={orbState}
        analyser={orbAnalyser}
        caption={caption}
        heard={orbState === 'thinking' ? response?.transcript : undefined}
        onStop={mic.isRecording ? mic.stop : voice.stop}
      />
    </div>
  )
}
