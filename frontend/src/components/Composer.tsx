import { Camera, Send } from 'lucide-react'
import { m } from 'motion/react'
import { useState } from 'react'
import { spring } from '../design/motion'
import { SHELL_COPY } from '../i18n/copy'
import type { LanguageCode } from '../types/api'

interface ComposerProps {
  language: LanguageCode
  disabled: boolean
  onSubmitText: (text: string) => void
  /** Optional shortcut to the document checker (camera / upload). */
  onOpenDocCheck?: () => void
}

/**
 * Pill composer. The orb above is the one and only mic, so this bar carries
 * just a Send button (highlighted when text is typed) and a Camera shortcut.
 */
export function Composer({ language, disabled, onSubmitText, onOpenDocCheck }: ComposerProps) {
  const [value, setValue] = useState('')
  const copy = SHELL_COPY[language]
  const hasText = value.trim().length > 0

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = value.trim()
    if (!trimmed) return
    setValue('')
    onSubmitText(trimmed)
  }

  return (
    <form
      onSubmit={submit}
      className="flex items-center gap-1.5 rounded-full border border-line bg-surface/90 p-1.5 shadow-float backdrop-blur"
    >
      {onOpenDocCheck && (
        <m.button
          type="button"
          onClick={onOpenDocCheck}
          whileTap={{ scale: 0.92 }}
          transition={spring.snappy}
          aria-label={copy.uploadShortcut}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sand text-ink-soft hover:text-ink"
        >
          <Camera className="h-5 w-5" aria-hidden="true" />
        </m.button>
      )}
      <label htmlFor="intake-text-input" className="sr-only">
        Type your trade, student status, or Kwara support question
      </label>
      <input
        id="intake-text-input"
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={copy.composerPlaceholder}
        aria-label="Type your trade, student status, or Kwara support question"
        className="min-h-[56px] min-w-0 flex-1 bg-transparent px-2 text-base font-medium text-ink placeholder:text-ink-soft focus:outline-none"
      />
      <m.button
        type="submit"
        disabled={disabled || !hasText}
        whileTap={{ scale: 0.92 }}
        animate={{ scale: hasText ? 1 : 0.94 }}
        transition={spring.snappy}
        aria-label="Send message to Iranlowo"
        className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full transition-colors ${
          hasText ? 'bg-brand text-on-brand shadow-float' : 'bg-sand text-ink-soft'
        } disabled:cursor-not-allowed`}
      >
        <Send className="h-5 w-5" aria-hidden="true" />
      </m.button>
    </form>
  )
}
