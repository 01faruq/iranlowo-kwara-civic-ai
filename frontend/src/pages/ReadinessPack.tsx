import { Sparkles } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { PackOutput } from '../components/PackOutput'
import { useCitizenSession } from '../context/CitizenSessionContext'
import { AUDIO_MANIFEST } from '../design/audioManifest'
import {
  ErrorNote,
  LoadingNote,
  PageIntro,
  Surface,
  inputClass,
  labelClass,
  textareaClass,
} from '../design/blocks'
import { STAGE_JOURNEYS } from '../design/stageJourneys'
import { Button } from '../design/ui'
import { usePackGenerator } from '../hooks/usePackGenerator'
import { useVoicePlayer } from '../hooks/useVoicePlayer'
import { SHELL_COPY } from '../i18n/copy'
import { DEMO_PERSONAS, IYA_OLOJA_BEATS } from '../i18n/strings'
import type { LanguageCode, Program } from '../types/api'

interface ReadinessPackProps {
  language: LanguageCode
  programs: Program[]
  autoGenerateNonce: number
}

const FALLBACK_PROGRAMS = [
  { id: 'kwara_ng_cares_2', name: 'Kwara NG-CARES 2.0 MSME Grant' },
  { id: 'kwassip_owo_isowo', name: 'KWASSIP Owo Isowo (Petty Trader Money)' },
  { id: 'kwara_bursary_2026', name: 'Kwara State Bursary Award' },
]

export function ReadinessPack({ language, programs, autoGenerateNonce }: ReadinessPackProps) {
  const {
    sessionId,
    selectedProgramId,
    setSelectedProgramId,
    oralStory,
    setOralStory,
    fundingGoal,
    setFundingGoal,
    matches,
    docCheckStatus,
    packSyncVersion,
    stageDemo,
    clearDemoCommand,
    notifyDemoBeatDone,
  } = useCitizenSession()

  const isPackDemoPending = Boolean(
    stageDemo.command &&
      STAGE_JOURNEYS[stageDemo.command.personaId].beats[stageDemo.command.beatIndex]?.targetTab ===
        'my-pack',
  )

  const gen = usePackGenerator({
    language,
    sessionId,
    selectedProgramId,
    oralStory,
    fundingGoal,
    verifiedDocTypes: docCheckStatus.passedDocTypes,
    syncVersion: packSyncVersion,
    skipAutoSync: isPackDemoPending,
    autoGenerateNonce,
  })
  const voice = useVoicePlayer()
  const copy = SHELL_COPY[language].pack
  const busy = Boolean(gen.loadingStage)
  const programOptions = programs.length > 0 ? programs : FALLBACK_PROGRAMS

  const playPackReadyClosing = () => {
    if (voice.isPlaying) {
      voice.stop()
      return
    }
    const clip = AUDIO_MANIFEST['09_pack_ready_yo']
    void voice.play({
      text: language === 'yo' ? clip.text : 'Your application folder My Pack is ready now with only official ₦0 government links.',
      language,
      clipId: language === 'yo' ? '09_pack_ready_yo' : null,
      englishGloss: clip.englishGloss,
    })
  }

  // Execute any StageJourney command targeting My Pack (StrictMode-safe).
  const handledCmdId = useRef<number | null>(null)
  useEffect(() => {
    const cmd = stageDemo.command
    if (!cmd || cmd.id === handledCmdId.current) return
    const journey = STAGE_JOURNEYS[cmd.personaId]
    const beat = journey.beats[cmd.beatIndex]
    if (!beat || beat.targetTab !== 'my-pack' || beat.actionKind !== 'pack_generate') return

    const timer = window.setTimeout(() => {
      if (handledCmdId.current === cmd.id) return
      handledCmdId.current = cmd.id
      clearDemoCommand(cmd.id)
      const targetProgramId = beat.programId ?? journey.defaultProgramId
      const activeStory = oralStory.trim() || beat.packStory || journey.defaultStory
      const activeGoal = fundingGoal.trim() || beat.packGoal || journey.defaultGoal
      setSelectedProgramId(targetProgramId)
      if (!oralStory.trim() && activeStory) setOralStory(activeStory)
      if (!fundingGoal.trim() && activeGoal) setFundingGoal(activeGoal)
      void (async () => {
        await gen.run({
          programId: targetProgramId,
          story: activeStory,
          fundingGoal: activeGoal,
          verifiedDocTypes: docCheckStatus.passedDocTypes.length
            ? docCheckStatus.passedDocTypes
            : (beat.verifiedDocTypes ?? []),
          activeSessionId: cmd.sessionId,
          activeLanguage: journey.language,
        })
        const clip = AUDIO_MANIFEST[beat.replyClipId]
        void voice.play({
          text: clip.text,
          language: journey.language,
          clipId: beat.replyClipId,
          englishGloss: clip.englishGloss,
          onEnded: () => notifyDemoBeatDone(cmd.id),
        })
      })()
    }, 0)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageDemo.command])

  const loadMamaSample = () => {
    const story = DEMO_PERSONAS.mamaBilikis.text
    setOralStory(story)
    setSelectedProgramId('kwara_ng_cares_2')
    setFundingGoal(IYA_OLOJA_BEATS.beat6GoalYo)
    void gen.run({
      programId: 'kwara_ng_cares_2',
      story,
      fundingGoal: IYA_OLOJA_BEATS.beat6GoalYo,
      activeSessionId: DEMO_PERSONAS.mamaBilikis.sessionId,
      activeLanguage: 'yo',
    })
  }

  return (
    <section aria-label="Application Readiness Pack" className="space-y-5">
      <div className="no-print space-y-5">
        <PageIntro title={copy.title} subtitle={copy.subtitle} />

        <Surface>
          <button
            type="button"
            onClick={loadMamaSample}
            disabled={busy}
            aria-label="Load Mama Bilikis sample story and generate readiness pack"
            className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-full border border-brand/60 bg-brand/10 px-4 text-base font-bold text-brand disabled:opacity-60"
          >
            <Sparkles className="h-5 w-5" aria-hidden="true" />
            <span>Load Mama Bilikis Pack</span>
          </button>

          <label htmlFor="pack-program-select" className={`mt-5 ${labelClass}`}>
            Target Kwara Program
          </label>
          <select
            id="pack-program-select"
            value={selectedProgramId}
            onChange={(e) => setSelectedProgramId(e.target.value)}
            aria-label="Select target Kwara program for readiness pack"
            className={`mt-2 ${inputClass}`}
          >
            {programOptions.map((prog) => (
              <option key={prog.id} value={prog.id}>
                {prog.name}
              </option>
            ))}
          </select>

          <label htmlFor="pack-oral-story" className={`mt-4 ${labelClass}`}>
            Your Spoken or Typed Story (Yorùbá / Pidgin / English)
          </label>
          <textarea
            id="pack-oral-story"
            rows={3}
            value={oralStory}
            onChange={(e) => setOralStory(e.target.value)}
            placeholder="Example: Mo ń ta ata ní Ọjà Ọba ní Ilorin West fún ọdún márùn-ún..."
            aria-label="Your spoken or typed business or student story"
            className={`mt-2 ${textareaClass}`}
          />

          <label htmlFor="pack-funding-goal" className={`mt-4 ${labelClass}`}>
            What You Will Use the Grant For (Optional)
          </label>
          <textarea
            id="pack-funding-goal"
            rows={2}
            value={fundingGoal}
            onChange={(e) => setFundingGoal(e.target.value)}
            placeholder="Example: Buy more bags of pepper, palm oil, and egusi, and hire one assistant."
            aria-label="What you will use the grant for"
            className={`mt-2 ${textareaClass}`}
          />

          <Button
            type="button"
            onClick={() => void gen.run()}
            disabled={busy}
            aria-label="Generate Readiness Pack"
            className="mt-4 w-full text-lg"
          >
            Generate Readiness Pack
          </Button>
        </Surface>
      </div>

      {gen.loadingStage && <LoadingNote stage={gen.loadingStage} />}
      {gen.error && <ErrorNote message={gen.error} />}
      {gen.pack && (
        <PackOutput
          pack={gen.pack}
          oralStory={oralStory}
          summary={gen.summary}
          onSummaryChange={gen.setSummary}
          copiedSummary={gen.copiedSummary}
          copiedWhatsapp={gen.copiedWhatsapp}
          onCopySummary={() => void gen.copy(gen.summary, 'summary')}
          onCopyWhatsapp={() => void gen.copy(gen.pack?.whatsapp_share_text ?? '', 'whatsapp')}
          matches={matches}
          docCheckStatus={docCheckStatus}
          isVoiceLoading={voice.isLoading}
          isSpeaking={voice.isPlaying}
          onPlayPackReady={playPackReadyClosing}
        />
      )}
    </section>
  )
}
