import { Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { submitVoiceIntake } from '../api/client'
import { ensurePlaybackContext } from '../audio/analysers'
import { Composer } from '../components/Composer'
import { FollowUpCard } from '../components/FollowUpCard'
import { HeroOrb } from '../components/HeroOrb'
import type { OrbState } from '../components/orb/presets'
import { ProfileChips } from '../components/ProfileChips'
import { ResultsSection } from '../components/ResultsSection'
import { VoiceStage } from '../components/VoiceStage'
import { useCitizenSession } from '../context/CitizenSessionContext'
import { AUDIO_MANIFEST, type AudioClipId } from '../design/audioManifest'
import { ErrorNote } from '../design/blocks'
import { STAGE_JOURNEYS } from '../design/stageJourneys'
import { useMicRecorder, type MicRejectReason } from '../hooks/useMicRecorder'
import { useVoicePlayer } from '../hooks/useVoicePlayer'
import type { LanguageCode, Program } from '../types/api'

interface FindHelpProps {
  language: LanguageCode
  programs: Program[]
  onPreparePack: (programId: string, story: string, sessionId: string) => void
  onOpenScamShield: () => void
  onOpenDocCheck: () => void
}

function getMicRejectCopy(reason: MicRejectReason, language: LanguageCode) {
  if (reason === 'too_short') {
    return {
      yo: 'Ohùn náà kúrú jù mà — ẹ dì í mú díẹ̀ sí i kí ẹ sì sọ iṣẹ́ yín.',
      pcm: 'That one too short o — hold am small longer or tap to talk.',
      en: 'That recording was too short. Tap to speak or hold slightly longer and tell me your trade.',
    }[language]
  }
  return {
    yo: 'Mi ò gbọ́ ohùn kankan mà — ẹ sọ̀rọ̀ ní ṣókí nítòsí máìkì tàbí kí ẹ lo àwọn bọ́tìnnì ìdáhùn.',
    pcm: 'I no hear any voice — talk closer to your mic or tap an option below.',
    en: 'No speech was detected. Please speak closer to your microphone or type below.',
  }[language]
}

export function FindHelp({
  language,
  programs,
  onPreparePack,
  onOpenScamShield,
  onOpenDocCheck,
}: FindHelpProps) {
  const {
    sessionId,
    profile,
    oralStory,
    fundingGoal,
    setFundingGoal,
    intakeResponse: response,
    docCheckStatus,
    conversation,
    applyIntakeResponse,
    resetSession,
    stageDemo,
    clearDemoCommand,
    notifyDemoBeatDone,
  } = useCitizenSession()

  const [loadingStage, setLoadingStage] = useState<string | null>(null)
  const [pendingHeard, setPendingHeard] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [autoSpeak, setAutoSpeak] = useState(true)
  const [voiceSessionOpen, setVoiceSessionOpen] = useState(false)
  const voice = useVoicePlayer()

  const runIntake = async (params: {
    activeSessionId?: string
    activeLanguage?: LanguageCode
    text?: string
    audioBlob?: Blob
    appendToStory?: boolean
    autoSpeak?: boolean
    inputMode?: 'voice' | 'text' | 'chip'
    overrideReplyClipId?: AudioClipId
    onSpeechDone?: () => void
  }) => {
    const activeSessionId = params.activeSessionId ?? sessionId
    const activeLanguage = params.activeLanguage ?? language
    const shouldSpeak = params.autoSpeak ?? autoSpeak
    setError(null)
    setPendingHeard(
      params.text?.trim()
        ? params.text.trim()
        : activeLanguage === 'yo'
          ? 'Ń kọ ohùn yín sílẹ̀...'
          : activeLanguage === 'pcm'
            ? 'Hearing your voice note...'
            : 'Transcribing your voice...',
    )
    setLoadingStage(
      activeLanguage === 'yo'
        ? 'Ń ṣàyẹ̀wò òfin ìjọba Kwara...'
        : activeLanguage === 'pcm'
          ? 'Checking Kwara official rules...'
          : 'Checking deterministic Kwara State rules...',
    )
    try {
      const next = await submitVoiceIntake({
        sessionId: activeSessionId,
        language: activeLanguage,
        text: params.text,
        audioBlob: params.audioBlob,
      })
      applyIntakeResponse(
        next,
        params.appendToStory !== false,
        params.inputMode ?? (params.audioBlob ? 'voice' : 'text'),
      )
      setLoadingStage(null)
      setPendingHeard(null)

      if (shouldSpeak) {
        const replyClipId = params.overrideReplyClipId ?? (next.audio_clip_id as AudioClipId | null)
        const manifestReply = replyClipId ? AUDIO_MANIFEST[replyClipId] : null
        if (next.status === 'NEEDS_MORE_INFO' && next.next_question_localized) {
          void voice.play({
            text: next.next_question_localized,
            language: activeLanguage,
            clipId: replyClipId,
            englishGloss:
              next.next_question_english ?? next.english_gloss ?? manifestReply?.englishGloss,
            fallbackAudioUrl: next.audio_url,
            onEnded: params.onSpeechDone,
          })
          return
        }
        if (
          next.status === 'COMPLETE' &&
          (next.spoken_summary_localized ?? next.spoken_summary_english ?? manifestReply?.text)
        ) {
          void voice.play({
            text:
              next.spoken_summary_localized ??
              next.spoken_summary_english ??
              manifestReply?.text ??
              '',
            language: activeLanguage,
            clipId: replyClipId,
            englishGloss:
              next.spoken_summary_english ?? next.english_gloss ?? manifestReply?.englishGloss,
            onEnded: params.onSpeechDone,
          })
          return
        }
      }
      params.onSpeechDone?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach intake service.')
      setLoadingStage(null)
      setPendingHeard(null)
      params.onSpeechDone?.()
    }
  }

  const handleMicReject = (reason: MicRejectReason) => {
    const msg = getMicRejectCopy(reason, language)
    setError(msg)
    if (autoSpeak) {
      void voice.play({
        text: msg,
        language,
        clipId: language === 'yo' ? 'yo_edge_unclear_audio' : null,
        englishGloss: getMicRejectCopy(reason, 'en'),
      })
    }
  }

  const mic = useMicRecorder((audioBlob) => {
    void runIntake({ audioBlob, autoSpeak: true, inputMode: 'voice' })
  }, handleMicReject)

  const agencyById = new Map(programs.map((p) => [p.id, p.agency]))
  const busy = Boolean(loadingStage)

  const handleReset = () => {
    voice.stop()
    mic.cancel()
    setVoiceSessionOpen(false)
    resetSession(`sess_${Date.now()}`)
    setError(null)
    setPendingHeard(null)
  }

  const handlePressStart = () => {
    void ensurePlaybackContext()
    voice.stop()
    setError(null)
    setVoiceSessionOpen(true)
    mic.pressStart()
  }

  const handleTapToggle = () => {
    void ensurePlaybackContext()
    voice.stop()
    setError(null)
    setVoiceSessionOpen(true)
    if (mic.isRecording) mic.stop()
    else void mic.start('tap')
  }

  const handleReplyByVoice = () => {
    void ensurePlaybackContext()
    voice.stop()
    setError(null)
    setVoiceSessionOpen(true)
    void mic.start('tap')
  }

  const handleCloseVoiceSession = () => {
    voice.stop()
    mic.cancel()
    setVoiceSessionOpen(false)
  }

  const handleOpenScamFromStage = () => {
    voice.stop()
    mic.cancel()
    setVoiceSessionOpen(false)
    onOpenScamShield()
  }

  // Execute generic StageJourney commands targeting Find Help (StrictMode-safe).
  const handledCmdId = useRef<number | null>(null)
  useEffect(() => {
    const cmd = stageDemo.command
    if (!cmd || cmd.id === handledCmdId.current) return
    const journey = STAGE_JOURNEYS[cmd.personaId]
    const beat = journey.beats[cmd.beatIndex]
    if (!beat || beat.targetTab !== 'find-help') return

    const timer = window.setTimeout(() => {
      if (handledCmdId.current === cmd.id) return
      handledCmdId.current = cmd.id
      clearDemoCommand(cmd.id)

      if (beat.actionKind === 'intake_turn' && beat.citizenText) {
        const submitBeatIntake = () => {
          void runIntake({
            activeSessionId: cmd.sessionId,
            activeLanguage: journey.language,
            text: beat.citizenText,
            appendToStory: true,
            autoSpeak: true,
            inputMode: 'voice',
            overrideReplyClipId: beat.replyClipId,
            onSpeechDone: () => notifyDemoBeatDone(cmd.id),
          })
        }

        if (stageDemo.roleplayVoice && beat.citizenClipId) {
          const citizenClip = AUDIO_MANIFEST[beat.citizenClipId]
          void voice.play({
            text: beat.citizenText,
            language: journey.language,
            clipId: beat.citizenClipId,
            englishGloss: beat.citizenEnglish ?? citizenClip.englishGloss,
            speaker: 'citizen',
            speakerLabel: beat.citizenLabel ? `${beat.citizenLabel} Speaking` : 'Citizen Speaking',
            onEnded: submitBeatIntake,
          })
        } else {
          submitBeatIntake()
        }
      } else if (beat.actionKind === 'funding_goal') {
        const goalClip = AUDIO_MANIFEST[beat.replyClipId]
        if (beat.citizenText) {
          setFundingGoal(beat.citizenText)
        }
        const playCitizenAnswer = () => {
          if (!stageDemo.roleplayVoice || !beat.citizenClipId || !beat.citizenText) {
            notifyDemoBeatDone(cmd.id)
            return
          }
          const citizenClip = AUDIO_MANIFEST[beat.citizenClipId]
          void voice.play({
            text: beat.citizenText,
            language: journey.language,
            clipId: beat.citizenClipId,
            englishGloss: beat.citizenEnglish ?? citizenClip.englishGloss,
            speaker: 'citizen',
            speakerLabel: beat.citizenLabel ? `${beat.citizenLabel} Speaking` : 'Citizen Speaking',
            onEnded: () => notifyDemoBeatDone(cmd.id),
          })
        }
        void voice.play({
          text: goalClip.text,
          language: journey.language,
          clipId: beat.replyClipId,
          englishGloss: goalClip.englishGloss,
          onEnded: playCitizenAnswer,
        })
      }
    }, 0)

    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageDemo.command])

  const handlePlayQuestion = () => {
    if (!response?.next_question_localized) return
    if (voice.isPlaying) {
      voice.stop()
      return
    }
    void voice.play({
      text: response.next_question_localized,
      language,
      clipId: response.audio_clip_id,
      englishGloss: response.next_question_english ?? response.english_gloss,
      fallbackAudioUrl: response.audio_url,
    })
  }

  const handlePlayCoaching = () => {
    const text = response?.spoken_summary_localized ?? response?.spoken_summary_english
    if (!text) return
    if (voice.isPlaying) {
      voice.stop()
      return
    }
    void voice.play({
      text,
      language,
      clipId: response?.audio_clip_id,
      englishGloss: response?.spoken_summary_english ?? response?.english_gloss,
    })
  }

  const handlePlayGoalQuestion = () => {
    if (voice.isPlaying) {
      voice.stop()
      return
    }
    if (language === 'yo') {
      const clip = AUDIO_MANIFEST['08_ask_goal_yo']
      void voice.play({
        text: clip.text,
        language: 'yo',
        clipId: '08_ask_goal_yo',
        englishGloss: clip.englishGloss,
      })
    } else {
      void voice.play({
        text: 'What will you use the grant for in your business?',
        language,
        englishGloss: 'What will you use the grant for in your business?',
      })
    }
  }

  const isCitizenRoleplay = voice.activeCaption?.speaker === 'citizen' && (voice.isPlaying || voice.isLoading)

  // ---- Orb state machine: listening > thinking > speaking > idle ----
  const orbState: OrbState =
    mic.isRecording || isCitizenRoleplay
      ? 'listening'
      : busy
        ? 'thinking'
        : voice.isPlaying || voice.isLoading
          ? 'speaking'
          : 'idle'
  const orbAnalyser = mic.isRecording ? mic.analyser : voice.isPlaying ? voice.analyser : null

  const isComplete = response?.status === 'COMPLETE'
  const hasPositiveMatch = Boolean(
    response?.matches.some((m) => m.match_status === 'ELIGIBLE' || m.match_status === 'CONDITIONAL'),
  )
  const topMatches = (response?.matches ?? []).filter(
    (m) => m.match_status === 'ELIGIBLE' || m.match_status === 'CONDITIONAL' || m.match_status === 'CLOSED_WAITLIST',
  )
  const stageOrbState: OrbState =
    orbState === 'idle' && isComplete && hasPositiveMatch ? 'verdict_verified' : orbState
  const stageOpen = stageDemo.active ? orbState !== 'idle' : voiceSessionOpen || orbState !== 'idle'
  const stepLabel =
    response && !isComplete
      ? language === 'yo'
        ? `Ìgbésẹ̀ ${response.intake_step ?? 1} / ${response.intake_total_steps ?? 4}`
        : `Step ${response.intake_step ?? 1} of ${response.intake_total_steps ?? 4}`
      : isComplete
        ? language === 'yo'
          ? 'Ti parí · ₦0 Ọ̀fẹ́'
          : 'Done · ₦0 FREE'
        : null

  const caption =
    mic.isRecording
      ? language === 'yo'
        ? 'Mo ń gbọ́ yín mà… ẹ sọ iṣẹ́ yín tàbí ohun tí ẹ fẹ́.'
        : language === 'pcm'
          ? 'I dey hear you… tell me your hustle or need.'
          : 'I am listening… tell me your trade or need.'
      : orbState === 'thinking'
        ? (loadingStage ?? 'Checking…')
        : (voice.activeCaption?.text ??
          response?.next_question_localized ??
          response?.spoken_summary_localized ??
          (language === 'yo'
            ? 'Tẹ bọ́ọ̀lù tàbí kí ẹ dì í mú láti sọ̀rọ̀.'
            : language === 'pcm'
              ? 'Tap or hold the orb to tell me your hustle or need.'
              : 'Tap or hold the orb to tell me your trade or need.'))

  const englishSubtitle =
    mic.isRecording
      ? 'I am listening… tell me your trade or what you need.'
      : orbState === 'thinking'
        ? 'Checking deterministic Kwara State rules against official records.'
        : (voice.activeCaption?.englishGloss ??
          response?.next_question_english ??
          response?.spoken_summary_english ??
          response?.english_gloss ??
          null)

  const handleStageStop = () => {
    if (mic.isRecording) {
      mic.stop()
      return
    }
    if (isCitizenRoleplay) {
      voice.finishNow()
      return
    }
    voice.stop()
  }

  const handleStageCancel = () => {
    mic.cancel()
  }

  const shownError = error ?? mic.error

  return (
    <div className="space-y-4">
      <HeroOrb
        language={language}
        state={orbState}
        disabled={busy}
        onPressStart={handlePressStart}
        onPressEnd={mic.pressEnd}
        onPressCancel={mic.pressCancel}
        onTapToggle={handleTapToggle}
      />

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setAutoSpeak((prev) => !prev)}
          aria-pressed={autoSpeak}
          aria-label="Toggle automatic voice replies"
          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-xs font-extrabold transition-colors ${
            autoSpeak
              ? 'border-brand/40 bg-[#D1FAE5]/70 text-[#065F46]'
              : 'border-line bg-surface/80 text-ink-soft'
          }`}
        >
          {autoSpeak ? (
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>
            {language === 'yo'
              ? autoSpeak
                ? 'Ohùn: Ń ṣiṣẹ́'
                : 'Ohùn: Dúró'
              : autoSpeak
                ? 'Voice Reply: ON'
                : 'Voice Reply: OFF'}
          </span>
        </button>
      </div>

      <ProfileChips profile={profile} fundingGoal={fundingGoal} docCheckStatus={docCheckStatus} />

      <Composer
        language={language}
        disabled={busy}
        onOpenDocCheck={onOpenDocCheck}
        onSubmitText={(text) => void runIntake({ text, autoSpeak, inputMode: 'text' })}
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
          onReplyByVoice={handleReplyByVoice}
          onOpenScamShield={onOpenScamShield}
          onReset={handleReset}
          onQuickReply={(reply) =>
            void runIntake({ text: reply, autoSpeak, inputMode: 'chip' })
          }
        />
      )}

      {response?.status === 'COMPLETE' && (
        <ResultsSection
          response={response}
          language={language}
          agencyById={agencyById}
          oralStory={oralStory}
          fundingGoal={fundingGoal}
          onSaveFundingGoal={(goal) => setFundingGoal(goal)}
          isVoiceLoading={voice.isLoading}
          isSpeaking={voice.isPlaying}
          onPlayCoaching={handlePlayCoaching}
          onPlayGoalQuestion={handlePlayGoalQuestion}
          onOpenScamShield={onOpenScamShield}
          onOpenDocCheck={onOpenDocCheck}
          onReset={handleReset}
          onPreparePack={onPreparePack}
        />
      )}

      {conversation.length > 2 && (
        <section
          aria-label="Conversation history"
          className="rounded-4xl border border-line bg-surface/80 p-4 shadow-float backdrop-blur"
        >
          <p className="text-xs font-extrabold uppercase tracking-wider text-ink-soft">
            {language === 'yo' ? 'Ìtàn Ìjíròrò Wa' : 'Conversation History'}
          </p>
          <div className="mt-2.5 max-h-56 space-y-2 overflow-y-auto pr-1">
            {conversation.map((turn) => (
              <div
                key={turn.id}
                className={`rounded-2xl px-3.5 py-2 text-sm ${
                  turn.role === 'citizen'
                    ? 'ml-6 bg-sand text-ink'
                    : 'mr-6 border border-brand/25 bg-[#D1FAE5]/45 text-ink'
                }`}
              >
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-soft">
                  {turn.role === 'citizen'
                    ? turn.inputMode === 'voice'
                      ? 'You (Voice)'
                      : 'You'
                    : 'Iranlowo'}
                </p>
                <p className="mt-0.5 font-medium leading-snug">{turn.text}</p>
                {language !== 'en' && turn.role === 'assistant' && turn.englishGloss && (
                  <p className="mt-1 text-xs font-medium text-ink-soft">EN: {turn.englishGloss}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <VoiceStage
        open={stageOpen}
        state={stageOrbState}
        analyser={orbAnalyser}
        language={language}
        stepLabel={stepLabel}
        speakerBadge={isCitizenRoleplay ? voice.activeCaption?.speakerLabel : null}
        caption={caption}
        englishSubtitle={englishSubtitle}
        heard={orbState === 'thinking' ? (pendingHeard ?? undefined) : undefined}
        notice={response?.interaction_notice ?? null}
        errorMessage={shownError}
        recordingMode={mic.recordingMode}
        elapsedSec={mic.elapsedSec}
        canReplyNow={
          orbState === 'speaking' && !isCitizenRoleplay && response?.status === 'NEEDS_MORE_INFO'
        }
        quickReplies={response?.status === 'NEEDS_MORE_INFO' ? response.quick_replies : []}
        onQuickReply={(reply) => {
          void ensurePlaybackContext()
          voice.stop()
          void runIntake({ text: reply, autoSpeak: true, inputMode: 'chip' })
        }}
        isComplete={isComplete}
        topMatches={topMatches}
        profile={profile}
        onPressStart={handlePressStart}
        onPressEnd={mic.pressEnd}
        onPressCancel={mic.pressCancel}
        onTapToggle={handleTapToggle}
        onStop={handleStageStop}
        onCancel={handleStageCancel}
        onReplyNow={handleReplyByVoice}
        onReplay={response ? (isComplete ? handlePlayCoaching : handlePlayQuestion) : undefined}
        onClose={handleCloseVoiceSession}
        onViewResults={handleCloseVoiceSession}
        onOpenScamShield={handleOpenScamFromStage}
      />
    </div>
  )
}
