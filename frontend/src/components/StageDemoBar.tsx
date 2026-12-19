import { ChevronRight, Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { ensurePlaybackContext } from '../audio/analysers'
import { useCitizenSession } from '../context/CitizenSessionContext'
import { spring } from '../design/motion'
import { STAGE_JOURNEYS } from '../design/stageJourneys'

/**
 * Compact floating Stage Demo helper bar driven dynamically by the active
 * citizen journey in STAGE_JOURNEYS (Mama Bilikis, Ibrahim, Sola, Rule Traps).
 */
export function StageDemoBar() {
  const {
    stageDemo,
    advanceStageDemo,
    setAutoPlay,
    setRoleplayVoice,
    exitStageDemo,
  } = useCitizenSession()

  const journey = STAGE_JOURNEYS[stageDemo.personaId]
  const beat = journey.beats[stageDemo.beatIndex] ?? journey.beats[0]
  const isLast = stageDemo.beatIndex >= journey.beats.length - 1
  const nextBeat = isLast ? null : journey.beats[stageDemo.beatIndex + 1]
  const nextStepLabel = isLast
    ? `Replay`
    : `Next (${nextBeat?.stepBadge ?? ''})`

  return (
    <AnimatePresence>
      {stageDemo.active && (
        <m.div
          key="stage-demo-bar"
          initial={{ y: 32, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 32, opacity: 0 }}
          transition={spring.snappy}
          role="region"
          aria-label={`${journey.name} Stage Demo controls`}
          className="no-print fixed bottom-[calc(4.9rem+env(safe-area-inset-bottom))] left-1/2 z-30 w-[calc(100%-1.5rem)] max-w-[456px] -translate-x-1/2"
        >
          <div className="flex items-center gap-1.5 rounded-full border border-brand/40 bg-surface/94 p-1.5 pl-3 shadow-float backdrop-blur-xl">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10px] font-extrabold uppercase tracking-wider text-brand">
                {journey.shortName} · {beat.stepBadge} ·{' '}
                {stageDemo.autoAdvancing ? 'Next up…' : beat.phase}
              </p>
              <p className="truncate text-xs font-bold text-ink">{beat.title}</p>
            </div>

            {!isLast && (
              <button
                type="button"
                onClick={() => {
                  void ensurePlaybackContext()
                  setAutoPlay(!stageDemo.autoPlay)
                }}
                aria-label={stageDemo.autoPlay ? 'Pause auto-advance' : 'Resume auto-advance'}
                aria-pressed={stageDemo.autoPlay}
                title={stageDemo.autoPlay ? 'Auto-play ON (tap to pause)' : 'Auto-play OFF'}
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                  stageDemo.autoPlay
                    ? 'border-brand/40 bg-brand/12 text-brand'
                    : 'border-line bg-sand/85 text-ink-soft'
                }`}
              >
                {stageDemo.autoPlay ? (
                  <Pause className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setRoleplayVoice(!stageDemo.roleplayVoice)}
              aria-label={
                stageDemo.roleplayVoice
                  ? 'Mute citizen roleplay voice'
                  : 'Enable citizen roleplay voice'
              }
              aria-pressed={stageDemo.roleplayVoice}
              title={stageDemo.roleplayVoice ? 'Roleplay voice ON' : 'Roleplay voice OFF'}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                stageDemo.roleplayVoice
                  ? 'border-brand/40 bg-brand/12 text-brand'
                  : 'border-line bg-sand/85 text-ink-soft'
              }`}
            >
              {stageDemo.roleplayVoice ? (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                void ensurePlaybackContext()
                advanceStageDemo()
              }}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-full bg-brand px-3 text-xs font-extrabold text-on-brand shadow-sm transition-transform active:scale-95"
            >
              <span>{nextStepLabel}</span>
              {isLast ? (
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={exitStageDemo}
              aria-label="Exit Demo Bar"
              title="Exit Demo Bar"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-sand/85 text-ink hover:bg-sand"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
