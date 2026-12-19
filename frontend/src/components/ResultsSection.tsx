import { Briefcase, FileCheck2, Loader2, RotateCcw, ShieldCheck, Target, Volume2 } from 'lucide-react'
import { m } from 'motion/react'
import { useState } from 'react'
import { staggerList } from '../design/motion'
import { Button } from '../design/ui'
import { IYA_OLOJA_BEATS } from '../i18n/strings'
import type { IntakeResponse, LanguageCode, ProgramMatch } from '../types/api'
import { VoiceOrb } from './orb/VoiceOrb'
import type { OrbState } from './orb/presets'
import { ProgramCard } from './ProgramCard'

interface ResultsSectionProps {
  response: IntakeResponse
  language: LanguageCode
  agencyById: Map<string, string>
  oralStory: string
  fundingGoal: string
  onSaveFundingGoal: (goal: string) => void
  isVoiceLoading?: boolean
  isSpeaking?: boolean
  onPlayCoaching?: () => void
  onPlayGoalQuestion?: () => void
  onOpenScamShield?: () => void
  onOpenDocCheck?: () => void
  onReset: () => void
  onPreparePack: (programId: string, story: string, sessionId: string) => void
}

const ORDER: Record<ProgramMatch['match_status'], number> = {
  ELIGIBLE: 0,
  CONDITIONAL: 1,
  CLOSED_WAITLIST: 2,
  INELIGIBLE: 3,
}

const GOAL_PROMPT: Record<LanguageCode, { heading: string; q: string; en?: string; placeholder: string; save: string; sampleLabel: string; sampleValue: string }> = {
  yo: {
    heading: 'Ìbéèrè ìkẹyìn (My Pack)',
    q: 'Ìbéèrè ìkẹyìn mà kí n tó kọ ìwé ìbéèrè yín sí èdè Gẹ̀ẹ́sì: bí ìjọba bá fún yín ní owó ìrànlọ́wọ́ yìí, kí ni ẹ óò fi ṣe lórí iṣẹ́ yín?',
    en: 'One final question before I write your application in English: if the government gives you this grant, what will you use it for in your business?',
    placeholder: 'Àpẹẹrẹ: Màá fi ra àpò ata, epo pupa, àti ẹ̀gúsí...',
    save: 'Fi kún My Pack',
    sampleLabel: 'Lo àpẹẹrẹ Mama Bilikis',
    sampleValue: IYA_OLOJA_BEATS.beat6GoalYo,
  },
  pcm: {
    heading: 'Last Question (My Pack)',
    q: 'Before I write your application for clean English: if government give you dis grant, wetin you go use am do for your business?',
    en: 'What will you use the grant for in your business?',
    placeholder: 'Example: I go buy more pepper, palm oil, and hire one helper...',
    save: 'Save to My Pack',
    sampleLabel: 'Use Mama Bilikis example',
    sampleValue: IYA_OLOJA_BEATS.beat6GoalEn,
  },
  en: {
    heading: 'Final Step (My Pack)',
    q: 'What will you use the grant for in your business?',
    placeholder: 'Example: Buy more bags of pepper, palm oil, and egusi, and hire one assistant...',
    save: 'Save to My Pack',
    sampleLabel: 'Use Mama Bilikis example',
    sampleValue: IYA_OLOJA_BEATS.beat6GoalEn,
  },
}

const HANDOFF_COPY: Record<LanguageCode, { scam: string; doc: string; pack: string; listen: string; stop: string }> = {
  yo: {
    scam: 'Ṣàyẹ̀wò Línkì WhatsApp',
    doc: 'Ṣàyẹ̀wò Àwòrán Ìwé',
    pack: 'Ṣe Àpò Ìbéèrè (My Pack)',
    listen: 'Gbọ́ Àlàyé',
    stop: 'Dá Ohùn Dúró',
  },
  pcm: {
    scam: 'Check WhatsApp Link',
    doc: 'Check My Documents',
    pack: 'Build My Pack',
    listen: 'Play Coaching',
    stop: 'Stop Voice',
  },
  en: {
    scam: 'Verify a WhatsApp Link',
    doc: 'Pre-check My Documents',
    pack: 'Build English Application',
    listen: 'Listen to Coaching',
    stop: 'Stop Voice',
  },
}

/** Completed eligibility results with spoken coaching, next-step pills, and funding-goal capture. */
export function ResultsSection({
  response,
  language,
  agencyById,
  oralStory,
  fundingGoal,
  onSaveFundingGoal,
  isVoiceLoading = false,
  isSpeaking = false,
  onPlayCoaching,
  onPlayGoalQuestion,
  onOpenScamShield,
  onOpenDocCheck,
  onReset,
  onPreparePack,
}: ResultsSectionProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const goalValue = draft ?? fundingGoal
  const matches = [...response.matches].sort((a, b) => ORDER[a.match_status] - ORDER[b.match_status])
  const hasPositive = matches.some(
    (match) => match.match_status === 'ELIGIBLE' || match.match_status === 'CONDITIONAL',
  )
  const primaryProgramId =
    matches.find((m) => m.program_id === 'kwara_ng_cares_2' && m.match_status !== 'INELIGIBLE')
      ?.program_id ??
    matches[0]?.program_id ??
    'kwara_ng_cares_2'

  const orbState: OrbState = hasPositive ? 'verdict_verified' : 'idle'
  const coachingText = response.spoken_summary_localized ?? response.spoken_summary_english
  const coachingEn = response.spoken_summary_english
  const goalCopy = GOAL_PROMPT[language]
  const handoff = HANDOFF_COPY[language]

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 rounded-4xl bg-stage p-3 pr-4 text-white shadow-glow">
        <VoiceOrb state={orbState} size={90} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-bold leading-tight">Verified Kwara Results</h2>
          <p className="mt-0.5 text-xs font-semibold text-white/80">
            ₦0 FREE · Checked deterministically against official Kwara rules.
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          aria-label="Check another citizen profile"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
        >
          <RotateCcw className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Warm 2-3 sentence spoken coaching card explaining WHY + ₦0 FREE + gaps */}
      {coachingText && (
        <div className="rounded-4xl border border-[#065F46]/35 bg-[#D1FAE5]/85 p-4 text-[#065F46] shadow-float backdrop-blur-md">
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex rounded-full bg-[#065F46] px-2.5 py-0.5 text-[11px] font-extrabold text-white">
              Spoken Coaching · ₦0 FREE
            </span>
            {onPlayCoaching && (
              <button
                type="button"
                onClick={onPlayCoaching}
                disabled={isVoiceLoading}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#065F46] bg-white px-3 text-xs font-extrabold text-[#065F46]"
              >
                {isVoiceLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Volume2 className={`h-3.5 w-3.5 ${isSpeaking ? 'animate-pulse' : ''}`} aria-hidden="true" />
                )}
                <span>{isSpeaking ? handoff.stop : handoff.listen}</span>
              </button>
            )}
          </div>
          <p className="mt-2.5 text-[15px] font-semibold leading-relaxed text-[#0F1A3D]">{coachingText}</p>
          {language !== 'en' && coachingEn && (
            <p className="mt-1.5 border-t border-[#065F46]/20 pt-1.5 text-xs font-medium leading-relaxed text-[#064E3B]">
              <strong className="mr-1 uppercase">EN:</strong>
              {coachingEn}
            </p>
          )}
        </div>
      )}

      {response.abstained && response.abstention_reason && (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-4xl border-2 border-[#334155] bg-[#E2E8F0] p-5 text-[#0F172A]"
        >
          <p className="text-lg font-extrabold text-[#334155]">UNVERIFIED / OUT-OF-SCOPE REQUEST</p>
          <p className="mt-2 text-base font-medium">{response.abstention_reason}</p>
          {response.official_fallback_urls.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-3">
              {response.official_fallback_urls.map((url) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#065F46] underline"
                >
                  {url}
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      <m.div variants={staggerList} initial="hidden" animate="show" className="space-y-4">
        {matches.map((match) => (
          <ProgramCard
            key={match.program_id}
            match={match}
            agency={agencyById.get(match.program_id)}
            onPreparePack={(programId) =>
              onPreparePack(programId, oralStory || response.transcript, response.session_id)
            }
          />
        ))}
      </m.div>

      {/* 3 Contextual Next-Step Hand-Off Pills across all 4 chapters */}
      <div className="space-y-2 rounded-4xl border border-line/80 bg-surface/80 p-4 shadow-float backdrop-blur-xl">
        <p className="text-xs font-extrabold uppercase tracking-wider text-ink-soft">
          Continue Your Journey
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {onOpenScamShield && (
            <button
              type="button"
              onClick={onOpenScamShield}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-full border border-[#991B1B]/35 bg-[#FEE2E2]/80 px-3 text-xs font-extrabold text-[#991B1B] transition-transform active:scale-95"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{handoff.scam}</span>
            </button>
          )}
          {onOpenDocCheck && (
            <button
              type="button"
              onClick={onOpenDocCheck}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-full border border-brand/40 bg-canvas/90 px-3 text-xs font-extrabold text-brand transition-transform active:scale-95"
            >
              <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{handoff.doc}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              onPreparePack(primaryProgramId, oralStory || response.transcript, response.session_id)
            }
            className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-full bg-brand px-3 text-xs font-extrabold text-on-brand transition-transform active:scale-95"
          >
            <Briefcase className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{handoff.pack}</span>
          </button>
        </div>
      </div>

      {/* Final Guided Prompt: Funding Goal -> Live syncs My Pack */}
      {hasPositive && (
        <div className="rounded-4xl border border-brand/35 bg-surface/85 p-4 shadow-float backdrop-blur-xl">
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-gold/25 px-2.5 py-0.5 text-[11px] font-extrabold text-accent">
              <Target className="h-3 w-3" aria-hidden="true" />
              <span>{goalCopy.heading}</span>
            </span>
            {onPlayGoalQuestion && (
              <button
                type="button"
                onClick={onPlayGoalQuestion}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-line bg-sand px-2.5 text-[11px] font-bold text-ink"
              >
                <Volume2 className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                <span>Play</span>
              </button>
            )}
          </div>
          <p className="mt-2 text-sm font-bold leading-snug text-ink">{goalCopy.q}</p>
          {language !== 'en' && goalCopy.en && (
            <p className="mt-1 text-xs font-medium text-ink-soft">
              <strong className="mr-1 uppercase">EN:</strong>
              {goalCopy.en}
            </p>
          )}
          <textarea
            rows={2}
            value={goalValue}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={goalCopy.placeholder}
            aria-label="What will you use the grant for in your business?"
            className="mt-2.5 w-full rounded-2xl border border-line bg-canvas/70 p-3 text-sm font-medium text-ink placeholder:text-ink-soft focus:border-brand focus:outline-none"
          />
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onSaveFundingGoal(goalCopy.sampleValue)
                setDraft(null)
              }}
              className="inline-flex min-h-[40px] items-center rounded-full border border-line bg-sand/80 px-3 text-xs font-bold text-ink"
            >
              {goalCopy.sampleLabel}
            </button>
            <button
              type="button"
              onClick={() => {
                onSaveFundingGoal(goalValue.trim())
                setDraft(null)
              }}
              disabled={!goalValue.trim()}
              className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-full bg-brand px-4 text-xs font-extrabold text-on-brand disabled:opacity-50"
            >
              {goalCopy.save}
            </button>
          </div>
          {fundingGoal && (
            <p className="mt-2 text-xs font-bold text-[#065F46]">
              ✓ Synced to My Pack formal English summary
            </p>
          )}
        </div>
      )}

      <Button type="button" tone="soft" onClick={onReset} className="w-full">
        <RotateCcw className="h-5 w-5" aria-hidden="true" />
        <span>New Check</span>
      </Button>
    </div>
  )
}
