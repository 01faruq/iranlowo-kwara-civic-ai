import { FlaskConical, ShieldCheck, X } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useState } from 'react'
import { duration, spring } from '../design/motion'
import { DEMO_PERSONAS } from '../i18n/strings'
import type { HealthResponse } from '../types/api'
import { EvalProofsPanel } from './EvalProofsPanel'

export type DemoPersonaKey = 'mamaBilikis' | 'ibrahim'

interface JudgeDrawerProps {
  open: boolean
  health: HealthResponse | null
  healthLoading: boolean
  onRefreshHealth: () => void
  onClose: () => void
  /** When provided, the Stage Demo tab is enabled (Find Help is active). */
  onPickPersona?: (key: DemoPersonaKey) => void
}

type DrawerTab = 'proofs' | 'demo'

const MONOGRAM: Record<DemoPersonaKey, string> = { mamaBilikis: 'MB', ibrahim: 'IB' }

/**
 * One subtle entry point for judges: Safety & Eval Proofs + Stage Demo
 * personas. Fully themed bottom sheet (no stark white popup in Night mode).
 */
export function JudgeDrawer({
  open,
  health,
  healthLoading,
  onRefreshHealth,
  onClose,
  onPickPersona,
}: JudgeDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>('proofs')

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
              <div>
                <p className="mb-3 text-sm font-semibold text-ink-soft">
                  100% synthetic personas for live demos. No real person is represented.
                </p>
                <div className="space-y-3">
                  {(Object.keys(MONOGRAM) as DemoPersonaKey[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      disabled={!onPickPersona}
                      onClick={() => {
                        onPickPersona?.(key)
                        onClose()
                      }}
                      aria-label={`Run synthetic demo for ${DEMO_PERSONAS[key].label}`}
                      className="flex min-h-[64px] w-full items-center gap-3 rounded-full border border-line bg-surface px-3 text-left text-base font-bold hover:bg-sand disabled:opacity-50"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-adire text-sm font-extrabold text-gold">
                        {MONOGRAM[key]}
                      </span>
                      <span>{DEMO_PERSONAS[key].label}</span>
                    </button>
                  ))}
                </div>
                {!onPickPersona && (
                  <p className="mt-3 text-xs font-semibold text-ink-soft">
                    Open the Find Help tab to run a persona.
                  </p>
                )}
              </div>
            )}
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
