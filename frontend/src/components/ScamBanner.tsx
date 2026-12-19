import { Loader2, ShieldAlert, ShieldCheck, ShieldQuestion, TriangleAlert, Volume2 } from 'lucide-react'
import { m } from 'motion/react'
import { useEffect } from 'react'
import { spring } from '../design/motion'
import { SCAM_HEADLINES } from '../i18n/strings'
import type { LanguageCode, ScamCheckResponse } from '../types/api'
import { VoiceOrb } from './orb/VoiceOrb'
import type { OrbState } from './orb/presets'

type Verdict = ScamCheckResponse['verdict']

/* Safety contract colours (docs/04 §2): identical in Daylight and Night. */
const STYLES: Record<Verdict, { box: string; chip: string; Icon: typeof ShieldAlert; orb: OrbState }> = {
  SCAM_HIGH_RISK: {
    box: 'border-2 border-[#991B1B] bg-[#FEE2E2] text-[#991B1B]',
    chip: 'bg-[#991B1B] text-white',
    Icon: ShieldAlert,
    orb: 'verdict_scam',
  },
  SUSPICIOUS: {
    box: 'border-2 border-[#92400E] bg-[#FEF3C7] text-[#92400E]',
    chip: 'bg-[#92400E] text-white',
    Icon: TriangleAlert,
    orb: 'idle',
  },
  VERIFIED_OFFICIAL: {
    box: 'border-2 border-[#065F46] bg-[#D1FAE5] text-[#065F46]',
    chip: 'bg-[#065F46] text-white',
    Icon: ShieldCheck,
    orb: 'verdict_verified',
  },
  UNVERIFIED_PROCEED_WITH_CAUTION: {
    box: 'border-2 border-[#334155] bg-[#E2E8F0] text-[#334155]',
    chip: 'bg-[#334155] text-white',
    Icon: ShieldQuestion,
    orb: 'idle',
  },
}

interface ScamBannerProps {
  result: ScamCheckResponse
  language: LanguageCode
  isVoiceLoading: boolean
  isSpeaking: boolean
  onPlay: () => void
}

/** Verdict banner wired to the orb's verified / scam visual language. */
export function ScamBanner({ result, language, isVoiceLoading, isSpeaking, onPlay }: ScamBannerProps) {
  const style = STYLES[result.verdict]
  const BannerIcon = style.Icon
  const isScam = result.verdict === 'SCAM_HIGH_RISK'

  // Haptic nudge on a scam verdict where supported (never required).
  useEffect(() => {
    if (isScam && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.([120, 60, 120])
    }
  }, [isScam, result])

  return (
    <m.div
      role="alert"
      aria-live="assertive"
      initial={{ opacity: 0, y: 16, x: 0 }}
      animate={isScam ? { opacity: 1, y: 0, x: [0, -8, 8, -5, 5, 0] } : { opacity: 1, y: 0, x: 0 }}
      transition={isScam ? { ...spring.soft, x: { duration: 0.5, delay: 0.1 } } : spring.soft}
      className={`rounded-4xl p-5 shadow-float ${style.box}`}
    >
      <div className="flex items-center gap-3">
        <div className="shrink-0 overflow-hidden rounded-3xl bg-stage">
          <VoiceOrb state={style.orb} size={88} />
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-extrabold ${style.chip}`}
        >
          <BannerIcon className="h-4 w-4" aria-hidden="true" />
          Risk {result.risk_score}/100
        </span>
      </div>
      <h2 className="mt-3 text-[1.45rem] font-extrabold leading-tight">
        {SCAM_HEADLINES[result.verdict][language]}
      </h2>
      <p className="mt-2 text-base font-semibold leading-relaxed">{result.localized_warning}</p>

      <button
        type="button"
        onClick={onPlay}
        disabled={isVoiceLoading}
        aria-label="Play voice safety warning"
        className="mt-4 inline-flex min-h-[56px] items-center gap-2 rounded-full border-2 border-current bg-white px-5 text-base font-extrabold shadow-sm hover:bg-white/90 disabled:opacity-60"
      >
        {isVoiceLoading ? (
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        ) : (
          <Volume2 className={`h-5 w-5 ${isSpeaking ? 'animate-pulse' : ''}`} aria-hidden="true" />
        )}
        <span>
          {isVoiceLoading ? 'Loading Voice Warning...' : isSpeaking ? 'Stop Voice Warning' : 'Play Voice Warning'}
        </span>
      </button>
    </m.div>
  )
}
