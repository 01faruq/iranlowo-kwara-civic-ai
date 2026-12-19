import { Square, Volume2 } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useRef } from 'react'
import { duration, spring } from '../design/motion'
import { VoiceOrb } from './orb/VoiceOrb'
import type { OrbState } from './orb/presets'
import { ORB_STATE_LABEL } from './orb/presets'

interface VoiceStageProps {
  open: boolean
  state: OrbState
  analyser: AnalyserNode | null
  /** Live caption: what the app is doing / saying right now. */
  caption: string
  /** Optional secondary line (e.g. what was heard). */
  heard?: string
  /** Stop handler for listening / speaking. Hidden while thinking. */
  onStop?: () => void
}

/**
 * Full-bleed Deep Adire Indigo stage shown while listening / thinking /
 * speaking. Constrained to the phone-width column on desktop.
 */
export function VoiceStage({ open, state, analyser, caption, heard, onStop }: VoiceStageProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (open) dialogRef.current?.focus()
  }, [open])

  const canStop = state === 'listening' || state === 'speaking'

  return (
    <AnimatePresence>
      {open && (
        <m.div
          key="voice-stage"
          className="fixed inset-0 z-40 flex justify-center bg-black/40"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: duration.base }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Iranlowo voice stage"
            tabIndex={-1}
            className="relative flex h-full w-full max-w-[480px] flex-col items-center justify-between overflow-hidden bg-stage px-6 pb-10 pt-16 text-white outline-none"
          >
            {/* Soft bottom ambient stage glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5"
              style={{
                background:
                  'radial-gradient(ellipse 80% 70% at 50% 100%, rgba(52,211,153,0.40) 0%, rgba(76,86,255,0.28) 38%, rgba(11,19,40,0) 72%)',
              }}
            />

            <div className="relative z-10 text-center" role="status" aria-live="polite">
              <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-gold">
                {ORB_STATE_LABEL[state]}
              </p>
            </div>

            <m.div
              className="relative z-10"
              initial={{ scale: 0.82, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={spring.soft}
            >
              <VoiceOrb state={state} analyser={analyser} size={320} />
            </m.div>

            <div className="relative z-10 flex w-full flex-col items-center gap-6 text-center">
              {heard && (
                <p className="max-w-sm text-sm font-semibold text-white/80">“{heard}”</p>
              )}
              <p className="min-h-[3.5rem] max-w-sm font-display text-2xl font-semibold leading-snug">
                {caption}
              </p>
              {canStop && onStop ? (
                <m.button
                  type="button"
                  onClick={onStop}
                  whileTap={{ scale: 0.94 }}
                  transition={spring.snappy}
                  aria-label={state === 'listening' ? 'Stop voice recording' : 'Stop voice playback'}
                  className="flex min-h-[64px] items-center gap-2.5 rounded-full bg-white px-8 text-lg font-extrabold text-[#0b1328] shadow-glow"
                >
                  {state === 'listening' ? (
                    <Square className="h-5 w-5 fill-current" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-5 w-5" aria-hidden="true" />
                  )}
                  <span>{state === 'listening' ? 'Done speaking' : 'Stop voice'}</span>
                </m.button>
              ) : (
                <div className="min-h-[64px]" aria-hidden="true" />
              )}
            </div>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
