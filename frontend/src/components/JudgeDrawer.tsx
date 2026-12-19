import { FlaskConical, Play, ShieldCheck, Volume2, VolumeX, X } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useState } from 'react'
import { ensurePlaybackContext } from '../audio/analysers'
import { useCitizenSession } from '../context/CitizenSessionContext'
import { duration, spring } from '../design/motion'
import {
  STAGE_JOURNEY_ORDER,
  STAGE_JOURNEYS,
  type StagePersonaId,
  type StagePhase,
} from '../design/stageJourneys'
import type { HealthResponse } from '../types/api'
import { EvalProofsPanel } from './EvalProofsPanel'

interface JudgeDrawerProps {
  open: boolean
  health: HealthResponse | null
  healthLoading: boolean
  onRefreshHealth: () => void
  onClose: () => void
}

type DrawerTab = 'proofs' | 'demo'

const PHASE_TONE: Record<StagePhase, string> = {
  Requesting: 'bg-[#DBEAFE] text-[#1E3A8A]',
  Guiding: 'bg-[#FEF3C7] text-[#92400E]',
  Recommendation: 'bg-[#D1FAE5] text-[#065F46]',
  'Scam Shield': 'bg-[#FEE2E2] text-[#991B1B]',
  'Doc Check': 'bg-[#E0E7FF] text-[#3730A3]',
  'Funding Goal': 'bg-[#FEF3C7] text-[#92400E]',
  'My Pack': 'bg-[#D1FAE5] text-[#065F46]',
  'Rule Trap': 'bg-[#FEE2E2] text-[#991B1B]',
  Abstention: 'bg-[#E2E8F0] text-[#334155]',
}

/**
 * One subtle entry point for judges: Safety & Eval Proofs + Interactive
 * Stage Demo Journey Map across 4 synthetic Kwara citizen use cases.
 */
export function JudgeDrawer({
  open,
  health,
  healthLoading,
  onRefreshHealth,
  onClose,
}: JudgeDrawerProps) {
  const { stageDemo, startStageDemo, jumpToStageBeat, setRoleplayVoice } = useCitizenSession()
  const [tab, setTab] = useState<DrawerTab>('proofs')
  const [selectedPersona, setSelectedPersona] = useState<StagePersonaId>(stageDemo.personaId)

  const journey = STAGE_JOURNEYS[selectedPersona]

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <m.div
          key="judge-drawer"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: duration.fast }}
          onClick={onClose}
        >
          <m.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="judge-drawer-title"
            className="max-h-[88dvh] w-full max-w-[480px] overflow-y-auto rounded-t-4xl border border-line bg-canvas/95 p-5 pb-8 text-ink shadow-glow backdrop-blur-xl"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={spring.soft}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="judge-drawer-title" className="text-xl font-bold">
                Judge &amp; Demo tools
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close judge and demo tools"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-sand text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div
              className="mb-4 grid grid-cols-2 rounded-full border border-line bg-surface p-1"
              role="tablist"
              aria-label="Judge tools"
            >
              {(
                [
                  ['proofs', 'Safety proofs', ShieldCheck],
                  ['demo', 'Stage Demo', FlaskConical],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`relative flex min-h-[44px] items-center justify-center gap-1.5 rounded-full text-sm font-bold ${
                    tab === id ? 'text-on-brand' : 'text-ink'
                  }`}
                >
                  {tab === id && (
                    <m.span
                      layoutId="judge-tab"
                      transition={spring.snappy}
                      className="absolute inset-0 rounded-full bg-brand"
                    />
                  )}
                  <Icon className="relative h-4 w-4" aria-hidden="true" />
                  <span className="relative">{label}</span>
                </button>
              ))}
            </div>

            {tab === 'proofs' ? (
              <EvalProofsPanel health={health} loading={healthLoading} onRefresh={onRefreshHealth} />
            ) : (
              <div className="space-y-4">
                <p className="text-xs font-semibold text-ink-soft">
                  100% synthetic Kwara personas running real backend rules + cached YarnGPT audio.
                </p>

                {/* Persona selector pills */}
                <div
                  className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
                  role="tablist"
                  aria-label="Select demo citizen journey"
                >
                  {STAGE_JOURNEY_ORDER.map((id) => {
                    const item = STAGE_JOURNEYS[id]
                    const isActive = id === selectedPersona
                    return (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setSelectedPersona(id)}
                        className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-extrabold transition-colors ${
                          isActive
                            ? 'border-brand bg-brand text-on-brand'
                            : 'border-line bg-surface text-ink hover:bg-sand'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-extrabold ${
                            isActive ? 'bg-white/20 text-white' : 'bg-adire text-gold'
                          }`}
                        >
                          {item.monogram}
                        </span>
                        <span>{item.shortName}</span>
                      </button>
                    )
                  })}
                </div>

                {/* Selected persona summary + roleplay voice toggle */}
                <div className="rounded-3xl border border-line bg-surface/90 p-3.5 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-extrabold text-ink">{journey.name}</h3>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-sand px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-ink">
                          {journey.languageLabel}
                        </span>
                        <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[10px] font-extrabold text-brand">
                          {journey.beats.length} Beats
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setRoleplayVoice(!stageDemo.roleplayVoice)}
                      aria-pressed={stageDemo.roleplayVoice}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-extrabold ${
                        stageDemo.roleplayVoice
                          ? 'border-brand/40 bg-brand/12 text-brand'
                          : 'border-line bg-sand text-ink-soft'
                      }`}
                    >
                      {stageDemo.roleplayVoice ? (
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>Roleplay {stageDemo.roleplayVoice ? 'ON' : 'OFF'}</span>
                    </button>
                  </div>
                  <p className="mt-2 text-xs font-medium leading-relaxed text-ink-soft">
                    {journey.tagline}
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      void ensurePlaybackContext()
                      startStageDemo(journey.id, 0, true)
                      onClose()
                    }}
                    className="mt-3 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-brand px-4 text-sm font-extrabold text-on-brand shadow-sm transition-transform active:scale-[0.98]"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Start Full Journey (1/{journey.beats.length})</span>
                  </button>
                </div>

                {/* Vertical connected Journey Map timeline */}
                <ol
                  className="relative space-y-2.5 pl-4 before:absolute before:bottom-4 before:left-[19px] before:top-4 before:w-[2px] before:bg-line"
                  aria-label={`${journey.name} journey map steps`}
                >
                  {journey.beats.map((beat) => {
                    const isCurrent =
                      stageDemo.active &&
                      stageDemo.personaId === journey.id &&
                      stageDemo.beatIndex === beat.beatIndex
                    return (
                      <li key={beat.beatIndex} className="relative pl-5">
                        <span
                          aria-hidden="true"
                          className={`absolute left-0 top-3.5 h-2.5 w-2.5 rounded-full ring-4 ring-canvas ${
                            isCurrent ? 'bg-brand' : 'bg-line'
                          }`}
                        />
                        <div
                          className={`flex items-center gap-2.5 rounded-2xl border p-2.5 transition-colors ${
                            isCurrent
                              ? 'border-brand/50 bg-brand/8'
                              : 'border-line/80 bg-surface/80'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] font-extrabold text-ink-soft">
                                {beat.stepBadge}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${PHASE_TONE[beat.phase]}`}
                              >
                                {beat.phase}
                              </span>
                            </div>
                            <p className="mt-1 text-sm font-bold leading-tight text-ink">
                              {beat.title}
                            </p>
                            <p className="mt-0.5 text-[11px] font-medium leading-snug text-ink-soft">
                              {beat.summary}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              void ensurePlaybackContext()
                              jumpToStageBeat(journey.id, beat.beatIndex)
                              onClose()
                            }}
                            aria-label={`Play ${journey.shortName} step ${beat.stepBadge}: ${beat.title}`}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-brand/35 bg-brand/10 text-brand transition-transform hover:bg-brand hover:text-on-brand active:scale-95"
                          >
                            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </div>
            )}
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
