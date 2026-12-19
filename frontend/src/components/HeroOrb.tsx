import { m } from 'motion/react'
import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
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
  onPressStart: () => void
  onPressEnd: () => void
  onPressCancel: () => void
  onTapToggle: () => void
}

const ORB_SIZE = 280

const GESTURE_HINT: Record<LanguageCode, string> = {
  yo: 'Tẹ̀ ẹ́ tàbí kí ẹ dì í mú láti sọ̀rọ̀',
  pcm: 'Tap or hold to talk',
  en: 'Tap or hold to speak',
}

/**
 * Daylight/Night hero supporting BOTH quick Tap-to-Talk and WhatsApp-style
 * Long-Tap (Press & Hold) without double-firing on pointer + click.
 */
export function HeroOrb({
  language,
  state,
  disabled,
  onPressStart,
  onPressEnd,
  onPressCancel,
  onTapToggle,
}: HeroOrbProps) {
  const hero = HERO_GREETINGS[language]
  const pointerActiveRef = useRef(false)

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (disabled || (event.pointerType === 'mouse' && event.button !== 0)) return
    event.preventDefault()
    pointerActiveRef.current = true
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Ignore if pointer capture is unsupported.
    }
    onPressStart()
  }

  const handlePointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    if (!pointerActiveRef.current) return
    pointerActiveRef.current = false
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // Ignore release errors.
    }
    onPressEnd()
  }

  const handlePointerCancel = () => {
    if (!pointerActiveRef.current) return
    pointerActiveRef.current = false
    onPressCancel()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onTapToggle()
    }
  }

  return (
    <section aria-label="Voice Civic Navigator" className="flex flex-col items-center text-center">
      <p className="text-sm font-extrabold text-accent">{getGreeting(language)}</p>
      <h1 className="mt-1 text-[1.9rem] font-bold leading-[1.1] text-ink">{hero.title}</h1>
      <p className="mt-2 max-w-sm text-base font-medium text-ink-soft">{hero.subtitle}</p>

      <div className="relative mt-1 flex items-center justify-center" style={{ width: ORB_SIZE, height: ORB_SIZE }}>
        <div
          aria-hidden="true"
          className="orb-halo pointer-events-none absolute -inset-10 rounded-full opacity-95"
        />
        <m.button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onKeyDown={handleKeyDown}
          onContextMenu={(e) => e.preventDefault()}
          disabled={disabled}
          whileTap={{ scale: 0.96 }}
          transition={spring.soft}
          aria-label={`${SHELL_COPY[language].tapToSpeak} — ${GESTURE_HINT[language]}`}
          className="relative touch-none select-none rounded-full bg-transparent p-0 focus-visible:outline-offset-8 disabled:opacity-70"
          style={{ width: ORB_SIZE, height: ORB_SIZE }}
        >
          <VoiceOrb state={state} size={ORB_SIZE} />
        </m.button>
      </div>

      <span className="-mt-1 text-lg font-extrabold text-ink">{SHELL_COPY[language].tapToSpeak}</span>
      <span className="mt-0.5 text-xs font-semibold text-ink-soft">{GESTURE_HINT[language]}</span>
    </section>
  )
}
