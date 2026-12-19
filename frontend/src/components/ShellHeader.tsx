import { Moon, ShieldCheck, Sun } from 'lucide-react'
import { m } from 'motion/react'
import { AdireHairline } from '../design/AdireHairline'
import { BrandMark } from '../design/BrandMark'
import { spring } from '../design/motion'
import { useTheme } from '../design/useTheme'
import { SHELL_COPY } from '../i18n/copy'
import { LANGUAGE_LABELS } from '../i18n/strings'
import type { HealthResponse, LanguageCode } from '../types/api'

const LANGUAGES: LanguageCode[] = ['yo', 'pcm', 'en']

interface ShellHeaderProps {
  language: LanguageCode
  onLanguageChange: (lang: LanguageCode) => void
  health: HealthResponse | null
  onOpenJudgeDrawer: () => void
}

const ICON_BUTTON =
  'flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface/80 text-ink-soft shadow-sm backdrop-blur hover:text-ink'

/** Sticky frosted-glass header (z-30). Content scrolls cleanly beneath it. */
export function ShellHeader({
  language,
  onLanguageChange,
  health,
  onOpenJudgeDrawer,
}: ShellHeaderProps) {
  const { theme, toggleTheme } = useTheme()
  const isNight = theme === 'night'

  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-canvas/80 backdrop-blur-xl backdrop-saturate-150">
      <div className="px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandMark size={42} className="shrink-0 drop-shadow-sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[1.35rem] font-extrabold leading-none tracking-[-0.03em] text-ink">
                  Iranlowo
                </span>
                {health?.demo_safe_mode && (
                  <span
                    className="rounded-full border border-[#92400E] bg-[#FEF3C7] px-1.5 py-0.5 text-[9px] font-extrabold text-[#92400E]"
                    aria-label="Demo Safe Mode is active"
                  >
                    DEMO
                  </span>
                )}
              </div>
              <p className="mt-1 truncate text-xs font-semibold text-ink-soft">
                {SHELL_COPY[language].tagline}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <m.button
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={spring.snappy}
              onClick={toggleTheme}
              aria-label={isNight ? 'Switch to Daylight mode' : 'Switch to Night mode'}
              aria-pressed={isNight}
              className={ICON_BUTTON}
            >
              {isNight ? (
                <Sun className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Moon className="h-5 w-5" aria-hidden="true" />
              )}
            </m.button>
            <m.button
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={spring.snappy}
              onClick={onOpenJudgeDrawer}
              aria-label="Judge and demo tools: safety proofs and stage demo personas"
              className={ICON_BUTTON}
            >
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </m.button>
          </div>
        </div>

        <div
          className="mt-3 grid grid-cols-3 rounded-full border border-line bg-surface/80 p-1"
          role="group"
          aria-label="Select interface language"
        >
          {LANGUAGES.map((code) => {
            const selected = language === code
            return (
              <button
                key={code}
                type="button"
                onClick={() => onLanguageChange(code)}
                aria-label={`Switch language to ${LANGUAGE_LABELS[code]}`}
                aria-pressed={selected}
                className={`relative min-h-[44px] rounded-full px-3 text-sm font-bold transition-colors ${
                  selected ? 'text-on-brand' : 'text-ink hover:bg-sand'
                }`}
              >
                {selected && (
                  <m.span
                    layoutId="language-pill"
                    transition={spring.snappy}
                    className="absolute inset-0 rounded-full bg-brand shadow-sm"
                  />
                )}
                <span className="relative">{LANGUAGE_LABELS[code]}</span>
              </button>
            )
          })}
        </div>
      </div>
      <AdireHairline className="block" />
    </header>
  )
}
