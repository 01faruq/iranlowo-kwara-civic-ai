import { AlertTriangle, HelpCircle, Loader2, Mic, RotateCcw, ShieldAlert, Volume2 } from 'lucide-react'
import { m } from 'motion/react'
import { riseIn } from '../design/motion'
import { Chip } from '../design/ui'
import type { IntakeResponse, InteractionNotice, LanguageCode } from '../types/api'

interface FollowUpCardProps {
  response: IntakeResponse
  language: LanguageCode
  busy: boolean
  isVoiceLoading: boolean
  isSpeaking: boolean
  onPlay: () => void
  onReplyByVoice: () => void
  onOpenScamShield?: () => void
  onReset: () => void
  onQuickReply: (reply: string) => void
}

function getNoticeMeta(notice: InteractionNotice, language: LanguageCode) {
  switch (notice) {
    case 'out_of_context':
      return {
        label:
          language === 'yo'
            ? 'Ìtọ́kasí sí Ètò Kwara'
            : language === 'pcm'
              ? 'Kwara Grants Only'
              : 'Outside Grant Scope',
        classes: 'border-[#92400E]/40 bg-[#FEF3C7] text-[#92400E]',
        icon: HelpCircle,
      }
    case 'unclear_audio':
      return {
        label:
          language === 'yo'
            ? 'Ohùn ò kedere — Ẹ tún sọ'
            : language === 'pcm'
              ? 'No hear well — Try again'
              : 'Audio Unclear — Retry',
        classes: 'border-[#92400E]/40 bg-[#FEF3C7] text-[#92400E]',
        icon: AlertTriangle,
      }
    case 'scam_redirect':
      return {
        label:
          language === 'yo'
            ? 'Ìkìlọ̀ Jìbìtì — Ṣàyẹ̀wò Scam Shield'
            : language === 'pcm'
              ? 'Scam Warning — Check Shield'
              : 'Possible Scam — Verify Safely',
        classes: 'border-[#991B1B]/50 bg-[#FEE2E2] text-[#991B1B]',
        icon: ShieldAlert,
      }
    default:
      return null
  }
}

/** Guided conversation: step progress, edge-case banner, 1 question, voice reply, quick chips. */
export function FollowUpCard({
  response,
  language,
  busy,
  isVoiceLoading,
  isSpeaking,
  onPlay,
  onReplyByVoice,
  onOpenScamShield,
  onReset,
  onQuickReply,
}: FollowUpCardProps) {
  const step = Math.max(1, response.intake_step ?? 1)
  const totalSteps = Math.max(step, response.intake_total_steps ?? 4)
  const progressPct = Math.min(100, Math.round((step / totalSteps) * 100))
  const notice: InteractionNotice = response.interaction_notice ?? 'ok'
  const noticeMeta = getNoticeMeta(notice, language)
  const NoticeIcon = noticeMeta?.icon

  return (
    <m.div
      variants={riseIn}
      initial="hidden"
      animate="show"
      className="rounded-4xl border border-line bg-surface p-5 shadow-float"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-[#FEF3C7] px-3.5 py-1 text-xs font-extrabold text-[#92400E] sm:text-sm">
          {language === 'yo'
            ? `Ìgbésẹ̀ ${step} / ${totalSteps}`
            : `Step ${step} of ${totalSteps}`}
        </span>
        <button
          type="button"
          onClick={onReset}
          aria-label="Start a new search"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line px-4 text-sm font-bold text-ink-soft hover:bg-sand"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Start Over</span>
        </button>
      </div>

      {/* Step-by-step progress bar */}
      <div
        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-sand"
        role="progressbar"
        aria-valuenow={step}
        aria-valuemin={1}
        aria-valuemax={totalSteps}
        aria-label={`Intake step ${step} of ${totalSteps}`}
      >
        <div
          className="h-full rounded-full bg-brand transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {noticeMeta && NoticeIcon && (
        <div
          role={notice === 'scam_redirect' ? 'alert' : 'status'}
          className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-sm font-extrabold ${noticeMeta.classes}`}
        >
          <span className="inline-flex items-center gap-2">
            <NoticeIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{noticeMeta.label}</span>
          </span>
          {notice === 'scam_redirect' && onOpenScamShield && (
            <button
              type="button"
              onClick={onOpenScamShield}
              className="rounded-full bg-[#991B1B] px-3 py-1.5 text-xs font-extrabold text-white"
            >
              Open Scam Shield
            </button>
          )}
        </div>
      )}

      {response.transcript && (
        <p className="mt-3 rounded-2xl bg-sand p-3.5 text-sm font-medium text-ink-soft">
          <strong className="text-ink">Heard:</strong> “{response.transcript}”
        </p>
      )}

      <p className="mt-4 font-display text-xl font-bold leading-snug text-ink">
        {response.next_question_localized}
      </p>
      {language !== 'en' && (response.next_question_english || response.english_gloss) && (
        <p className="mt-2 rounded-2xl border border-line/80 bg-sand/70 px-3 py-2 text-sm font-medium text-ink-soft">
          <strong className="mr-1.5 text-xs font-extrabold uppercase tracking-wide text-accent">
            EN:
          </strong>
          {response.next_question_english ?? response.english_gloss}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={onPlay}
          disabled={isVoiceLoading}
          aria-label="Play voice question"
          className="inline-flex min-h-[54px] items-center gap-2 rounded-full border-2 border-[#065F46] bg-[#D1FAE5] px-5 text-base font-extrabold text-[#065F46] hover:bg-[#A7F3D0] disabled:opacity-60"
        >
          {isVoiceLoading ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <Volume2 className={`h-5 w-5 ${isSpeaking ? 'animate-pulse' : ''}`} aria-hidden="true" />
          )}
          <span>{isVoiceLoading ? 'Loading...' : isSpeaking ? 'Stop Voice' : 'Play Voice'}</span>
        </button>

        <button
          type="button"
          onClick={onReplyByVoice}
          disabled={busy}
          aria-label="Reply to this question by voice"
          className="inline-flex min-h-[54px] items-center gap-2 rounded-full bg-brand px-5 text-base font-extrabold text-on-brand shadow-float transition-transform active:scale-95 disabled:opacity-60"
        >
          <Mic className="h-5 w-5" aria-hidden="true" />
          <span>{language === 'yo' ? 'Dáhùn lóhùn' : 'Reply by Voice'}</span>
        </button>
      </div>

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
