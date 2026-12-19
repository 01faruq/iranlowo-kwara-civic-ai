import { Sparkles } from 'lucide-react'
import { PackOutput } from '../components/PackOutput'
import {
  ErrorNote,
  LoadingNote,
  PageIntro,
  Surface,
  inputClass,
  labelClass,
  textareaClass,
} from '../design/blocks'
import { Button } from '../design/ui'
import { usePackGenerator } from '../hooks/usePackGenerator'
import { SHELL_COPY } from '../i18n/copy'
import { DEMO_PERSONAS } from '../i18n/strings'
import type { LanguageCode, Program } from '../types/api'

interface ReadinessPackProps {
  language: LanguageCode
  programs: Program[]
  sessionId: string
  selectedProgramId: string
  onSelectedProgramIdChange: (id: string) => void
  oralStory: string
  onOralStoryChange: (story: string) => void
  autoGenerateNonce: number
}

const FALLBACK_PROGRAMS = [
  { id: 'kwara_ng_cares_2', name: 'Kwara NG-CARES 2.0 MSME Grant' },
  { id: 'kwassip_petty_trader', name: 'KWASSIP Owo Isowo (Petty Trader Money)' },
  { id: 'kwara_bursary_2026', name: 'Kwara State Bursary Award' },
]

export function ReadinessPack(props: ReadinessPackProps) {
  const { language, programs, selectedProgramId, onSelectedProgramIdChange, oralStory, onOralStoryChange } =
    props
  const gen = usePackGenerator(props)
  const copy = SHELL_COPY[language].pack
  const busy = Boolean(gen.loadingStage)
  const programOptions = programs.length > 0 ? programs : FALLBACK_PROGRAMS

  const loadMamaSample = () => {
    const story = DEMO_PERSONAS.mamaBilikis.text
    onOralStoryChange(story)
    onSelectedProgramIdChange('kwara_ng_cares_2')
    void gen.run({
      programId: 'kwara_ng_cares_2',
      story,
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
            onChange={(e) => onSelectedProgramIdChange(e.target.value)}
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
            onChange={(e) => onOralStoryChange(e.target.value)}
            placeholder="Example: Mo ń ta ata ní Ọjà Ọba ní Ilorin West fún ọdún márùn-ún..."
            aria-label="Your spoken or typed business or student story"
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
        />
      )}
    </section>
  )
}
