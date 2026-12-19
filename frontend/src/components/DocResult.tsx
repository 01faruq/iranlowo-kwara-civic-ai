import { AlertTriangle, CheckCircle2, FileWarning, Loader2, ShieldCheck, Volume2 } from 'lucide-react'
import { m } from 'motion/react'
import { Reveal, Surface } from '../design/blocks'
import { staggerList, tickIn } from '../design/motion'
import type { DocumentVerifyResponse, LanguageCode } from '../types/api'
import { DocFileCard } from './DocFileCard'

/* Safety contract colours: identical in Daylight and Night. */
function overallBadge(status: DocumentVerifyResponse['overall_status']) {
  switch (status) {
    case 'READY':
      return { label: 'READY TO SUBMIT', classes: 'border-2 border-[#065F46] bg-[#D1FAE5] text-[#065F46]' }
    case 'NEEDS_FIXES':
      return {
        label: 'NEEDS FIXES BEFORE SUBMITTING',
        classes: 'border-2 border-[#92400E] bg-[#FEF3C7] text-[#92400E]',
      }
    case 'UNREADABLE_RETAKE':
    default:
      return {
        label: 'UNREADABLE — RETAKE PHOTO',
        classes: 'border-2 border-[#991B1B] bg-[#FEE2E2] text-[#991B1B]',
      }
  }
}

interface DocResultProps {
  result: DocumentVerifyResponse
  language?: LanguageCode
  isVoiceLoading?: boolean
  isSpeaking?: boolean
  onPlayGuidance?: () => void
}

export function DocResult({
  result,
  language = 'en',
  isVoiceLoading = false,
  isSpeaking = false,
  onPlayGuidance,
}: DocResultProps) {
  const badge = overallBadge(result.overall_status)
  const anySharpPassed = result.files.some((f) => f.quality_check.passed)
  const glarePassed = result.files.every((f) => f.quality_check.issue !== 'OVEREXPOSED_GLARE')

  return (
    <div className="space-y-4">
      <Reveal>
        <div role="alert" aria-live="assertive" className={`rounded-4xl p-5 shadow-float ${badge.classes}`}>
          <h2 className="text-[1.4rem] font-extrabold leading-tight">{badge.label}</h2>
          <span className="mt-2 inline-block rounded-full bg-white/80 px-3 py-1 text-sm font-extrabold text-[#0F172A]">
            {result.program_name}
          </span>
          <p className="mt-3 text-base font-semibold leading-relaxed">{result.localized_guidance}</p>
          {language !== 'en' && result.english_gloss && (
            <p className="mt-2 rounded-2xl border border-current/20 bg-white/75 px-3 py-2 text-xs font-semibold leading-relaxed text-[#0F172A] sm:text-sm">
              <strong className="mr-1.5 uppercase">EN:</strong>
              {result.english_gloss}
            </p>
          )}
          {result.overall_status === 'READY' && anySharpPassed && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-extrabold text-[#065F46]">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Sharpness Pass ✓
              </span>
              {glarePassed && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1">
                  Glare Pass ✓
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1">
                Deleted from memory ✓
              </span>
            </div>
          )}
          {onPlayGuidance && (
            <button
              type="button"
              onClick={onPlayGuidance}
              disabled={isVoiceLoading}
              className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 border-current bg-white px-4 text-sm font-extrabold shadow-sm disabled:opacity-60"
            >
              {isVoiceLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Volume2 className={`h-4 w-4 ${isSpeaking ? 'animate-pulse' : ''}`} aria-hidden="true" />
              )}
              <span>{isSpeaking ? 'Stop Coaching' : 'Play Voice Coaching'}</span>
            </button>
          )}
        </div>
      </Reveal>

      {result.name_consistency_issues.length > 0 && (
        <Reveal>
          <div
            role="alert"
            aria-live="assertive"
            className="rounded-4xl border-2 border-[#991B1B] bg-[#FEE2E2] p-5 text-[#991B1B]"
          >
            <div className="flex items-center gap-2.5">
              <FileWarning className="h-7 w-7 shrink-0" aria-hidden="true" />
              <h3 className="text-lg font-extrabold">Cross-Document Name Mismatch Detected</h3>
            </div>
            <ul className="mt-3 space-y-2">
              {result.name_consistency_issues.map((issue, idx) => (
                <li key={idx} className="text-base font-bold">
                  {issue}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      )}

      <Reveal>
        <Surface>
          <h3 className="text-lg font-bold text-ink">Image Quality Gate &amp; Extracted Fields</h3>
          <div className="mt-3 space-y-3">
            {result.files.map((file) => (
              <DocFileCard key={file.filename} file={file} />
            ))}
          </div>
        </Surface>
      </Reveal>

      <Reveal>
        <Surface>
          <h3 className="text-lg font-bold text-ink">
            Missing Required Documents ({result.missing_required_docs.length})
          </h3>
          {result.missing_required_docs.length === 0 ? (
            <div className="mt-3 flex items-center gap-2.5 rounded-2xl bg-[#D1FAE5] p-4 text-base font-bold text-[#065F46]">
              <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
              <span>All required documents for this scheme are accounted for!</span>
            </div>
          ) : (
            <m.ul
              variants={staggerList}
              initial="hidden"
              animate="show"
              className="mt-3 space-y-2.5"
              aria-label="Missing required documents"
            >
              {result.missing_required_docs.map((doc) => (
                <m.li
                  key={doc}
                  variants={tickIn}
                  className="flex items-start gap-2.5 rounded-2xl border border-[#92400E]/40 bg-[#FEF3C7] p-3.5 text-base font-bold text-[#92400E]"
                >
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{doc}</span>
                </m.li>
              ))}
            </m.ul>
          )}
        </Surface>
      </Reveal>
    </div>
  )
}
