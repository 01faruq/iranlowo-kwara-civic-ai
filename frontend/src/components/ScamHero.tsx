import { AnimatePresence, m } from 'motion/react'
import { spring } from '../design/motion'
import { usePrefersReducedMotion } from '../design/usePrefersReducedMotion'
import { SHELL_COPY } from '../i18n/copy'
import type { LanguageCode } from '../types/api'
import { VoiceOrb } from './orb/VoiceOrb'
import type { OrbState } from './orb/presets'

interface ScamHeroProps {
  language: LanguageCode
  orbState: OrbState
  shaking: boolean
  onShakeDone: () => void
  isVerified: boolean
}

const HERO_ORB_SIZE = 116

/**
 * Compact Scam Shield hero pairing the localized title + 1-line explainer
 * with a single persistent <VoiceOrb /> status centerpiece (never remounted
 * across state changes so WebGL transitions smoothly).
 */
export function ScamHero({
  language,
  orbState,
  shaking,
  onShakeDone,
  isVerified,
}: ScamHeroProps) {
  const copy = SHELL_COPY[language].scam
  const reducedMotion = usePrefersReducedMotion()

  const statusKey =
    orbState === 'thinking'
      ? 'thinking'
      : orbState === 'verdict_scam'
        ? 'verdict_scam'
        : orbState === 'verdict_verified'
          ? 'verdict_verified'
          : 'idle'

  const pillClass =
    statusKey === 'verdict_scam'
      ? 'border border-[#991B1B] bg-[#FEE2E2] text-[#991B1B]'
      : statusKey === 'verdict_verified'
        ? 'border border-[#065F46] bg-[#D1FAE5] text-[#065F46]'
        : statusKey === 'thinking'
          ? 'border border-brand/40 bg-brand/10 text-brand'
          : 'border border-line/80 bg-surface/75 text-ink-soft backdrop-blur-md'

  const dotClass =
    statusKey === 'verdict_scam'
      ? 'bg-[#991B1B]'
      : statusKey === 'verdict_verified'
        ? 'bg-[#065F46]'
        : statusKey === 'thinking'
          ? 'bg-brand animate-pulse'
          : 'bg-emerald'

  const haloClass =
    orbState === 'verdict_scam'
      ? 'orb-halo-scam'
      : orbState === 'verdict_verified'
        ? 'orb-halo-verified'
        : 'orb-halo'

  const shouldShake = shaking && !reducedMotion

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <h1 className="text-[1.6rem] font-bold leading-tight text-ink">{copy.title}</h1>
        <p className="mt-1 text-sm font-medium leading-snug text-ink-soft sm:text-base">
          {copy.subtitle}
        </p>
        <div
          className={`mt-2.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold transition-colors ${pillClass}`}
        >
          <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} aria-hidden="true" />
          <span>{copy.orbStatus[statusKey]}</span>
        </div>
      </div>

      <div
        className="relative flex shrink-0 items-center justify-center"
        style={{ width: HERO_ORB_SIZE, height: HERO_ORB_SIZE }}
      >
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-5 rounded-full opacity-95 transition-all duration-500 ${haloClass}`}
        />

        <m.div
          className="relative rounded-full"
          animate={shouldShake ? { x: [0, -10, 10, -7, 7, -3, 0] } : { x: 0 }}
          transition={
            shouldShake ? { duration: 0.46, ease: 'easeInOut' } : { duration: 0.16 }
          }
          onAnimationComplete={() => {
            if (shaking) onShakeDone()
          }}
        >
          <VoiceOrb state={orbState} size={HERO_ORB_SIZE} />
        </m.div>

        <AnimatePresence>
          {isVerified && (
            <m.div
              key="verified-seal"
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={spring.bouncy}
              aria-hidden="true"
              className="absolute -bottom-1 -right-1 flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#065F46] bg-[#D1FAE5] text-[#065F46] shadow-float"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
              >
                <m.path
                  d="M5 13l4 4L19 7"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.45, ease: 'easeOut', delay: 0.1 }}
                />
              </svg>
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
