import { Loader2, RotateCcw, Volume2 } from 'lucide-react'
import { m } from 'motion/react'
import { riseIn } from '../design/motion'
import { Chip } from '../design/ui'
import type { IntakeResponse, LanguageCode } from '../types/api'

interface FollowUpCardProps {
  response: IntakeResponse
  language: LanguageCode
  busy: boolean
  isVoiceLoading: boolean
  isSpeaking: boolean
  onPlay: () => void
  onReset: () => void
  onQuickReply: (reply: string) => void
}

/** Guided conversation: exactly one question card at a time. */
export function FollowUpCard({
  response,
  language,
  busy,
  isVoiceLoading,
  isSpeaking,
  onPlay,
  onReset,
  onQuickReply,
}: FollowUpCardProps) {
  return (
    <m.div
      variants={riseIn}
      initial="hidden"
      animate="show"
      className="rounded-4xl border border-line bg-surface p-5 shadow-float"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-[#FEF3C7] px-3.5 py-1 text-sm font-extrabold text-[#92400E]">
          1 Quick Follow-Up Question
        </span>
        <button
          type="button"
          onClick={onReset}
          aria-label="Start a new search"
          className="inline-flex min-h-[48px] items-center gap-1.5 rounded-full border border-line px-4 text-sm font-bold text-ink-soft hover:bg-sand"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Start Over</span>
        </button>
      </div>

      {response.transcript && (
        <p className="mt-3 rounded-2xl bg-sand p-3.5 text-sm font-medium text-ink-soft">
          <strong className="text-ink">Heard:</strong> “{response.transcript}”
        </p>
      )}

      <p className="mt-4 font-display text-xl font-bold leading-snug text-ink">
        {response.next_question_localized}
      </p>
      {language !== 'en' && response.next_question_english && (
        <p className="mt-1.5 text-base font-medium text-ink-soft">{response.next_question_english}</p>
      )}

      <button
        type="button"
        onClick={onPlay}
        disabled={isVoiceLoading}
        aria-label="Play voice question"
        className="mt-4 inline-flex min-h-[56px] items-center gap-2 rounded-full border-2 border-[#065F46] bg-[#D1FAE5] px-5 text-base font-extrabold text-[#065F46] hover:bg-[#A7F3D0] disabled:opacity-60"
      >
        {isVoiceLoading ? (
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        ) : (
          <Volume2 className={`h-5 w-5 ${isSpeaking ? 'animate-pulse' : ''}`} aria-hidden="true" />
        )}
        <span>{isVoiceLoading ? 'Loading Voice...' : isSpeaking ? 'Stop Voice' : 'Play Voice'}</span>
      </button>

      {response.quick_replies.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2.5" role="group" aria-label="Quick reply options">
          {response.quick_replies.map((reply) => (
            <Chip
              key={reply}
              type="button"
              onClick={() => onQuickReply(reply)}
              disabled={busy}
              aria-label={`Reply: ${reply}`}
              className="!border-brand !bg-brand !text-on-brand"
            >
              {reply}
            </Chip>
          ))}
        </div>
      )}
    </m.div>
  )
}
