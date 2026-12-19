import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Mic,
  ShieldAlert,
  Square,
  Volume2,
  X,
} from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { duration, spring } from '../design/motion'
import type { RecordingMode } from '../hooks/useMicRecorder'
import type {
  CitizenProfile,
  InteractionNotice,
  LanguageCode,
  ProgramMatch,
} from '../types/api'
import { VoiceOrb } from './orb/VoiceOrb'
import type { OrbState } from './orb/presets'
import { ORB_STATE_LABEL } from './orb/presets'
import { ProfileChips } from './ProfileChips'

interface VoiceStageProps {
  open: boolean
  state: OrbState
  analyser: AnalyserNode | null
  language?: LanguageCode
  /** Primary spoken caption (in active language). */
  caption: string
  /** Optional step badge (e.g. "Step 2 of 4"). */
  stepLabel?: string | null
  /** Optional speaker badge (e.g. "Mama Bilikis Speaking" during roleplay demo). */
  speakerBadge?: string | null
  /** Optional readable English translation shown underneath when language is yo/pcm. */
  englishSubtitle?: string | null
  /** Optional secondary line for the current turn only (never stale previous turn). */
  heard?: string
  /** Edge-case notice banner rendered inline inside the stage. */
  notice?: InteractionNotice | null
  /** Non-fatal mic or network error rendered inside the stage without closing voice chat. */
  errorMessage?: string | null
  /** Live recording mode ('tap' vs 'hold') and elapsed seconds. */
  recordingMode?: RecordingMode
  elapsedSec?: number
  /** Whether a barge-in "Reply by Voice" action should appear while speaking. */
  canReplyNow?: boolean
  /** Tappable option chips rendered right inside the voice chat screen. */
  quickReplies?: string[]
  onQuickReply?: (reply: string) => void
  /** True once intake has completed with recommendations/verdict. */
  isComplete?: boolean
  topMatches?: ProgramMatch[]
  /** Extracted profile slots shown as subtle glass chips under the captions. */
  profile?: CitizenProfile | null
  /** Interactive orb gestures so users can talk again directly inside VoiceStage. */
  onPressStart?: () => void
  onPressEnd?: () => void
  onPressCancel?: () => void
  onTapToggle?: () => void
  /** Stop handler for listening / speaking. */
  onStop?: () => void
  /** Cancel handler that discards active recording without sending. */
  onCancel?: () => void
  /** Barge-in / reply handler that stops playback and immediately starts listening. */
  onReplyNow?: () => void
  /** Replay Iranlowo's last spoken question or coaching message. */
  onReplay?: () => void
  /** Exit the persistent voice chat overlay back to the main screen. */
  onClose?: () => void
  /** Navigate from completed voice chat to full grant cards & official links. */
  onViewResults?: () => void
  /** Navigate to Scam Shield when a scam link is detected in intake. */
  onOpenScamShield?: () => void
}

function formatElapsed(sec: number): string {
  const mins = Math.floor(sec / 60)
  const secs = sec % 60
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`
}

/**
 * Full-bleed Deep Adire Indigo voice chat screen. Stays open across multi-turn
 * conversations (listening -> thinking -> speaking -> waiting for reply -> complete)
 * so citizens can talk back-and-forth naturally or tap quick reply options.
 */
export function VoiceStage({
  open,
  state,
  analyser,
  language = 'en',
  caption,
  stepLabel = null,
  speakerBadge = null,
  englishSubtitle,
  heard,
  notice = null,
  errorMessage = null,
  recordingMode = 'tap',
  elapsedSec = 0,
  canReplyNow = false,
  quickReplies = [],
  onQuickReply,
  isComplete = false,
  topMatches = [],
  profile = null,
  onPressStart,
  onPressEnd,
  onPressCancel,
  onTapToggle,
  onStop,
  onCancel,
  onReplyNow,
  onReplay,
  onClose,
  onViewResults,
  onOpenScamShield,
}: VoiceStageProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const pointerActiveRef = useRef(false)

  useEffect(() => {
    if (open) dialogRef.current?.focus()
  }, [open])

  const isWaitingForReply =
    (state === 'idle' || state === 'verdict_verified') && !isComplete
  const orbInteractive =
    state !== 'thinking' && Boolean(onPressStart && onPressEnd && onTapToggle)

  const showEnglishGloss =
    (language === 'yo' || language === 'pcm') &&
    Boolean(englishSubtitle && englishSubtitle.trim() && englishSubtitle.trim() !== caption.trim())

  const showQuickReplies =
    state !== 'listening' &&
    state !== 'thinking' &&
    !isComplete &&
    quickReplies.length > 0 &&
    Boolean(onQuickReply)

  const stateLabel = isWaitingForReply
    ? language === 'yo'
      ? 'Ó ṣetán — Sọ̀rọ̀'
      : language === 'pcm'
        ? 'Your turn'
        : 'Your turn'
    : ORB_STATE_LABEL[state]

  const modeHint =
    state === 'listening'
      ? recordingMode === 'hold'
        ? language === 'yo'
          ? 'Tu ú sílẹ̀ láti fi ránṣẹ́'
          : language === 'pcm'
            ? 'Release finger to send'
            : 'Release to send'
        : language === 'yo'
          ? 'Tẹ “Mo ti parí” nígbà tí ẹ bá parí'
          : language === 'pcm'
            ? 'Tap Done when you finish'
            : 'Tap Done when finished'
      : isWaitingForReply
        ? language === 'yo'
          ? 'Tẹ bọ́ọ̀lù tàbí kí ẹ dì í mú láti dáhùn — tàbí yan ìdáhùn ní ìsàlẹ̀'
          : language === 'pcm'
            ? 'Tap or hold the orb to reply — or pick option below'
            : 'Tap or hold the orb to reply — or pick an option below'
        : null

  const handleOrbPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (!orbInteractive || !onPressStart || (event.pointerType === 'mouse' && event.button !== 0)) {
      return
    }
    event.preventDefault()
    pointerActiveRef.current = true
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Ignore unsupported pointer capture.
    }
    onPressStart()
  }

  const handleOrbPointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    if (!pointerActiveRef.current) return
    pointerActiveRef.current = false
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // Ignore release errors.
    }
    onPressEnd?.()
  }

  const handleOrbPointerCancel = () => {
    if (!pointerActiveRef.current) return
    pointerActiveRef.current = false
    onPressCancel?.()
  }

  const handleOrbKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!orbInteractive || !onTapToggle) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onTapToggle()
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <m.div
          key="voice-stage"
          className="fixed inset-0 z-40 flex justify-center bg-black/45"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: duration.base }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Iranlowo voice conversation"
            tabIndex={-1}
            className="relative flex h-full w-full max-w-[480px] flex-col overflow-hidden bg-stage px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-5 text-white outline-none"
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

            {/* Top bar: step badge | live status | close X */}
            <div className="relative z-10 flex items-center justify-between gap-2">
              <div className="min-w-[84px]">
                {stepLabel && (
                  <span className="inline-block rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-extrabold text-white/90">
                    {stepLabel}
                  </span>
                )}
              </div>

              <div className="flex flex-col items-center text-center" role="status" aria-live="polite">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold">
                    {stateLabel}
                  </p>
                  {state === 'listening' && (
                    <span className="rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-extrabold text-emerald-200">
                      {formatElapsed(elapsedSec)}
                    </span>
                  )}
                </div>
                {speakerBadge && (
                  <span className="mt-1 inline-block rounded-full border border-white/25 bg-white/12 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-md">
                    {speakerBadge}
                  </span>
                )}
              </div>

              <div className="flex min-w-[84px] justify-end">
                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close voice conversation"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur hover:bg-white/20"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Interactive center orb */}
            <div className="relative z-10 mt-2 flex shrink-0 flex-col items-center">
              <m.div
                initial={{ scale: 0.86, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={spring.soft}
              >
                {orbInteractive ? (
                  <button
                    type="button"
                    onPointerDown={handleOrbPointerDown}
                    onPointerUp={handleOrbPointerUp}
                    onPointerCancel={handleOrbPointerCancel}
                    onKeyDown={handleOrbKeyDown}
                    onContextMenu={(e) => e.preventDefault()}
                    aria-label={
                      state === 'listening'
                        ? 'Stop speaking and send'
                        : language === 'yo'
                          ? 'Tẹ̀ ẹ́ tàbí dì í mú láti dáhùn'
                          : 'Tap or hold to reply by voice'
                    }
                    className="relative flex touch-none select-none items-center justify-center rounded-full bg-transparent p-0 focus-visible:outline-offset-4"
                  >
                    <VoiceOrb state={state} analyser={analyser} size={208} />
                  </button>
                ) : (
                  <VoiceOrb state={state} analyser={analyser} size={208} />
                )}
              </m.div>
              {modeHint && (
                <p className="mt-1 max-w-xs text-center text-xs font-semibold text-white/75">
                  {modeHint}
                </p>
              )}
            </div>

            {/* Scrollable middle section: captions, EN gloss, banners, chips, quick replies */}
            <div className="relative z-10 mt-2 flex min-h-0 flex-1 flex-col items-center gap-2.5 overflow-y-auto px-1 pb-2 text-center">
              {heard && (
                <p className="max-w-sm rounded-2xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/85">
                  “{heard}”
                </p>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="flex w-full max-w-md items-center gap-2 rounded-2xl border border-amber-300/60 bg-amber-500/20 px-3.5 py-2 text-left text-xs font-bold text-amber-100"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {notice === 'scam_redirect' && (
                <div
                  role="alert"
                  className="flex w-full max-w-md flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-400/70 bg-red-600/25 px-3.5 py-2 text-left text-xs font-bold text-red-100"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldAlert className="h-4 w-4 shrink-0 text-red-300" aria-hidden="true" />
                    <span>Official Kwara grants are ₦0 FREE.</span>
                  </span>
                  {onOpenScamShield && (
                    <button
                      type="button"
                      onClick={onOpenScamShield}
                      className="rounded-full bg-red-500 px-3 py-1 text-[11px] font-extrabold text-white"
                    >
                      Open Scam Shield
                    </button>
                  )}
                </div>
              )}

              <p className="max-w-md font-display text-lg font-semibold leading-snug text-white">
                {caption}
              </p>

              {showEnglishGloss && (
                <div
                  className="w-full max-w-md rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2 text-left backdrop-blur-md"
                  aria-label="English translation subtitle"
                >
                  <span className="mr-1.5 inline-block rounded bg-gold/25 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-gold">
                    EN
                  </span>
                  <span className="text-xs font-medium leading-relaxed text-white/88">
                    {englishSubtitle}
                  </span>
                </div>
              )}

              <ProfileChips profile={profile} variant="stage" className="max-w-md" />

              {showQuickReplies && onQuickReply && (
                <div
                  className="flex w-full max-w-md flex-wrap justify-center gap-2 pt-1"
                  role="group"
                  aria-label="Voice chat quick reply options"
                >
                  {quickReplies.map((reply) => (
                    <button
                      key={reply}
                      type="button"
                      onClick={() => onQuickReply(reply)}
                      className="min-h-[42px] rounded-full border border-emerald-300/60 bg-emerald-500/20 px-4 text-xs font-extrabold text-emerald-50 backdrop-blur transition-transform hover:bg-emerald-500/35 active:scale-95"
                    >
                      {reply}
                    </button>
                  ))}
                </div>
              )}

              {isComplete && topMatches.length > 0 && (
                <div className="flex w-full max-w-md flex-col gap-1.5 pt-1 text-left">
                  {topMatches.slice(0, 2).map((match) => (
                    <div
                      key={match.program_id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-300/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-50"
                    >
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                        <span className="truncate">{match.program_name}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-extrabold uppercase">
                        ₦0
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Persistent bottom action bar */}
            <div className="relative z-10 mt-2 flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {state === 'listening' && (
                <>
                  {onCancel && (
                    <m.button
                      type="button"
                      onClick={onCancel}
                      whileTap={{ scale: 0.94 }}
                      transition={spring.snappy}
                      aria-label="Cancel recording"
                      className="flex min-h-[52px] items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur hover:bg-white/20"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      <span>{language === 'yo' ? 'Fagilé' : 'Cancel'}</span>
                    </m.button>
                  )}
                  {onStop && (
                    <m.button
                      type="button"
                      onClick={onStop}
                      whileTap={{ scale: 0.94 }}
                      transition={spring.snappy}
                      aria-label="Stop voice recording"
                      className="flex min-h-[52px] items-center gap-2 rounded-full bg-white px-7 text-base font-extrabold text-[#0b1328] shadow-glow"
                    >
                      <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                      <span>{language === 'yo' ? 'Mo ti parí' : 'Done speaking'}</span>
                    </m.button>
                  )}
                </>
              )}

              {state === 'speaking' && (
                <>
                  {canReplyNow && onReplyNow && (
                    <m.button
                      type="button"
                      onClick={onReplyNow}
                      whileTap={{ scale: 0.94 }}
                      transition={spring.snappy}
                      aria-label="Reply now by voice"
                      className="flex min-h-[52px] items-center gap-2 rounded-full bg-emerald-400 px-6 text-sm font-extrabold text-[#052E22] shadow-glow"
                    >
                      <Mic className="h-4 w-4" aria-hidden="true" />
                      <span>{language === 'yo' ? 'Dáhùn lóhùn' : 'Reply by Voice'}</span>
                    </m.button>
                  )}
                  {onStop && (
                    <m.button
                      type="button"
                      onClick={onStop}
                      whileTap={{ scale: 0.94 }}
                      transition={spring.snappy}
                      aria-label="Stop voice playback"
                      className="flex min-h-[52px] items-center gap-2 rounded-full bg-white px-6 text-sm font-extrabold text-[#0b1328] shadow-glow"
                    >
                      <Volume2 className="h-5 w-5" aria-hidden="true" />
                      <span>{language === 'yo' ? 'Dá dúró' : 'Stop voice'}</span>
                    </m.button>
                  )}
                </>
              )}

              {isWaitingForReply && (
                <>
                  {onReplay && (
                    <m.button
                      type="button"
                      onClick={onReplay}
                      whileTap={{ scale: 0.94 }}
                      transition={spring.snappy}
                      aria-label="Replay question"
                      className="flex min-h-[52px] items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur hover:bg-white/20"
                    >
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                      <span>{language === 'yo' ? 'Tún gbọ́' : 'Replay'}</span>
                    </m.button>
                  )}
                  {onReplyNow && (
                    <m.button
                      type="button"
                      onClick={onReplyNow}
                      whileTap={{ scale: 0.94 }}
                      transition={spring.snappy}
                      aria-label="Speak your answer"
                      className="flex min-h-[52px] items-center gap-2 rounded-full bg-emerald-400 px-7 text-base font-extrabold text-[#052E22] shadow-glow"
                    >
                      <Mic className="h-5 w-5" aria-hidden="true" />
                      <span>{language === 'yo' ? 'Dáhùn lóhùn' : 'Tap to Answer'}</span>
                    </m.button>
                  )}
                </>
              )}

              {isComplete && state !== 'listening' && state !== 'speaking' && state !== 'thinking' && (
                <>
                  {onReplay && (
                    <m.button
                      type="button"
                      onClick={onReplay}
                      whileTap={{ scale: 0.94 }}
                      transition={spring.snappy}
                      aria-label="Replay coaching summary"
                      className="flex min-h-[52px] items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur hover:bg-white/20"
                    >
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                      <span>{language === 'yo' ? 'Tún gbọ́' : 'Replay'}</span>
                    </m.button>
                  )}
                  {onViewResults && (
                    <m.button
                      type="button"
                      onClick={onViewResults}
                      whileTap={{ scale: 0.94 }}
                      transition={spring.snappy}
                      className="flex min-h-[52px] items-center gap-2 rounded-full bg-emerald-400 px-6 text-sm font-extrabold text-[#052E22] shadow-glow"
                    >
                      <span>
                        {language === 'yo'
                          ? 'Wo Àwọn Ètò & Líǹkì'
                          : 'View Grants & Official Links'}
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </m.button>
                  )}
                </>
              )}

              {state === 'thinking' && <div className="min-h-[52px]" aria-hidden="true" />}
            </div>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
