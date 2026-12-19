import {
  Globe,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  TriangleAlert,
  Volume2,
} from 'lucide-react'
import { m } from 'motion/react'
import { spring } from '../design/motion'
import { SHELL_COPY } from '../i18n/copy'
import { SCAM_HEADLINES } from '../i18n/strings'
import type { LanguageCode, ScamCheckResponse } from '../types/api'

type Verdict = ScamCheckResponse['verdict']

/* Safety contract colours (docs/04 §2): identical in Daylight and Night. */
const STYLES: Record<
  Verdict,
  { box: string; chip: string; iconWrap: string; Icon: typeof ShieldAlert }
> = {
  SCAM_HIGH_RISK: {
    box: 'border-2 border-[#991B1B] bg-[#FEE2E2] text-[#991B1B]',
    chip: 'bg-[#991B1B] text-white',
    iconWrap: 'bg-[#991B1B] text-white',
    Icon: ShieldAlert,
  },
  SUSPICIOUS: {
    box: 'border-2 border-[#92400E] bg-[#FEF3C7] text-[#92400E]',
    chip: 'bg-[#92400E] text-white',
    iconWrap: 'bg-[#92400E] text-white',
    Icon: TriangleAlert,
  },
  VERIFIED_OFFICIAL: {
    box: 'border-2 border-[#065F46] bg-[#D1FAE5] text-[#065F46]',
    chip: 'bg-[#065F46] text-white',
    iconWrap: 'bg-[#065F46] text-white',
    Icon: ShieldCheck,
  },
  UNVERIFIED_PROCEED_WITH_CAUTION: {
    box: 'border-2 border-[#334155] bg-[#E2E8F0] text-[#334155]',
    chip: 'bg-[#334155] text-white',
    iconWrap: 'bg-[#334155] text-white',
    Icon: ShieldQuestion,
  },
}

function parseHostname(rawUrl: string): string {
  try {
    const candidate = rawUrl.includes('://') ? rawUrl : `https://${rawUrl}`
    return new URL(candidate).hostname.toLowerCase()
  } catch {
    return rawUrl
  }
}

interface ScamBannerProps {
  result: ScamCheckResponse
  language: LanguageCode
  isVoiceLoading: boolean
  isSpeaking: boolean
  onPlay: () => void
}

/** High-contrast verdict banner using WCAG AAA safety contract colours. */
export function ScamBanner({
  result,
  language,
  isVoiceLoading,
  isSpeaking,
  onPlay,
}: ScamBannerProps) {
  const style = STYLES[result.verdict]
  const BannerIcon = style.Icon
  const copy = SHELL_COPY[language].scam
  const isVerified = result.verdict === 'VERIFIED_OFFICIAL'
  const verifiedHosts = isVerified
    ? Array.from(new Set(result.extracted_urls.map(parseHostname).filter(Boolean)))
    : []

  return (
    <m.div
      role="alert"
      aria-live="assertive"
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.98 }}
      transition={spring.snappy}
      className={`rounded-4xl p-5 shadow-float ${style.box}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full shadow-sm ${style.iconWrap}`}
            aria-hidden="true"
          >
            {isVerified ? (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-6 w-6"
              >
                <m.path
                  d="M5 13l4 4L19 7"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.45, ease: 'easeOut', delay: 0.08 }}
                />
              </svg>
            ) : (
              <BannerIcon className="h-6 w-6" />
            )}
          </span>
          {isVerified && (
            <span className="text-xs font-extrabold uppercase tracking-wide text-[#065F46]">
              {copy.verifiedSealTitle}
            </span>
          )}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-extrabold ${style.chip}`}
        >
          <BannerIcon className="h-4 w-4" aria-hidden="true" />
          {copy.riskLabel} {result.risk_score}/100
        </span>
      </div>

      <h2 className="mt-3.5 text-[1.45rem] font-extrabold leading-tight">
        {SCAM_HEADLINES[result.verdict][language]}
      </h2>
      <p className="mt-2 text-base font-semibold leading-relaxed">{result.localized_warning}</p>
      {language !== 'en' && result.english_gloss && (
        <p className="mt-2 rounded-2xl border border-current/20 bg-white/70 px-3 py-2 text-xs font-semibold leading-relaxed text-[#0F172A] sm:text-sm">
          <strong className="mr-1.5 uppercase tracking-wide">EN:</strong>
          {result.english_gloss}
        </p>
      )}

      {verifiedHosts.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2" aria-label={copy.verifiedSealTitle}>
          {verifiedHosts.map((host) => (
            <span
              key={host}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#065F46]/40 bg-white/90 px-3 py-1 text-xs font-extrabold text-[#065F46]"
            >
              <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{host}</span>
            </span>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={onPlay}
        disabled={isVoiceLoading}
        aria-label={copy.playVoice}
        className="mt-4 inline-flex min-h-[56px] items-center gap-2 rounded-full border-2 border-current bg-white px-5 text-base font-extrabold shadow-sm hover:bg-white/90 disabled:opacity-60"
      >
        {isVoiceLoading ? (
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        ) : (
          <Volume2 className={`h-5 w-5 ${isSpeaking ? 'animate-pulse' : ''}`} aria-hidden="true" />
        )}
        <span>
          {isVoiceLoading ? copy.loadingVoice : isSpeaking ? copy.stopVoice : copy.playVoice}
        </span>
      </button>
    </m.div>
  )
}
