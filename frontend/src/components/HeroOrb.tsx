import { m } from 'motion/react'
import { getGreeting } from '../design/greetings'
import { spring } from '../design/motion'
import { SHELL_COPY } from '../i18n/copy'
import { HERO_GREETINGS } from '../i18n/strings'
import type { LanguageCode } from '../types/api'
import { VoiceOrb } from './orb/VoiceOrb'
import type { OrbState } from './orb/presets'

interface HeroOrbProps {
  language: LanguageCode
  state: OrbState
  disabled: boolean
  onTap: () => void
}

const ORB_SIZE = 300

/**
 * Daylight/Night hero. The orb canvas is transparent and floats over a soft
 * tinted atmospheric halo (no hard disc), so the dark glass blends into the
 * cream canvas instead of sitting in a box.
 */
export function HeroOrb({ language, state, disabled, onTap }: HeroOrbProps) {
  const hero = HERO_GREETINGS[language]
  return (
    <section aria-label="Voice Civic Navigator" className="flex flex-col items-center text-center">
      <p className="text-sm font-extrabold text-accent">{getGreeting(language)}</p>
      <h1 className="mt-1 text-[1.9rem] font-bold leading-[1.1] text-ink">{hero.title}</h1>
      <p className="mt-2 max-w-sm text-base font-medium text-ink-soft">{hero.subtitle}</p>

      <div className="relative mt-1 flex items-center justify-center" style={{ width: ORB_SIZE, height: ORB_SIZE }}>
        {/* Atmospheric halo: indigo above, emerald/gold pooling below */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-10 rounded-full opacity-90"
          style={{
            background:
              'radial-gradient(closest-side, rgb(76 86 255 / 0.20) 0%, rgb(4 120 87 / 0.14) 48%, rgb(232 176 74 / 0.08) 68%, rgb(0 0 0 / 0) 100%)',
            filter: 'blur(14px)',
          }}
        />
        <m.button
          type="button"
          onClick={onTap}
          disabled={disabled}
          whileTap={{ scale: 0.97 }}
          transition={spring.soft}
          aria-label="Tap to speak your need"
          className="relative rounded-full bg-transparent p-0 focus-visible:outline-offset-8 disabled:opacity-70"
          style={{ width: ORB_SIZE, height: ORB_SIZE }}
        >
          <VoiceOrb state={state} size={ORB_SIZE} />
        </m.button>
      </div>

      <span className="-mt-1 text-lg font-extrabold text-ink">{SHELL_COPY[language].tapToSpeak}</span>
    </section>
  )
}
