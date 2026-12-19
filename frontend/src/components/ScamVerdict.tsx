import { CheckCircle2, ExternalLink, ShieldCheck, XCircle } from 'lucide-react'
import { m } from 'motion/react'
import { tickIn } from '../design/motion'
import { SHELL_COPY } from '../i18n/copy'
import type { LanguageCode, ScamCheckResponse } from '../types/api'
import { ScamBanner } from './ScamBanner'

const RULE_STAGGER = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1, delayChildren: 0.12 } },
} as const

interface ScamVerdictProps {
  result: ScamCheckResponse
  language: LanguageCode
  isVoiceLoading: boolean
  isSpeaking: boolean
  onPlay: () => void
}

export function ScamVerdict({
  result,
  language,
  isVoiceLoading,
  isSpeaking,
  onPlay,
}: ScamVerdictProps) {
  const copy = SHELL_COPY[language].scam

  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.24 }}
      className="space-y-4"
    >
      <ScamBanner
        result={result}
        language={language}
        isVoiceLoading={isVoiceLoading}
        isSpeaking={isSpeaking}
        onPlay={onPlay}
      />

      <div className="rounded-4xl border border-line/80 bg-surface/80 p-5 shadow-float backdrop-blur-xl">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-ink">{copy.rulesTitle}</h3>
          <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-sand px-2.5 text-xs font-extrabold text-ink">
            {result.triggered_rules.length}
          </span>
        </div>

        {result.triggered_rules.length === 0 ? (
          <div className="mt-3 flex items-center gap-2.5 rounded-2xl border border-[#065F46]/30 bg-[#D1FAE5] p-4 text-base font-bold text-[#065F46]">
            <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
            <span>{copy.noRulesTriggered}</span>
          </div>
        ) : (
          <m.ul
            variants={RULE_STAGGER}
            initial="hidden"
            animate="show"
            className="mt-3 space-y-2.5"
            aria-label={copy.rulesTitle}
          >
            {result.triggered_rules.map((rule, idx) => {
              const title = copy.ruleLabels[rule.code] ?? rule.code.replace(/_/g, ' ')
              return (
                <m.li
                  key={`${rule.code}-${idx}`}
                  variants={tickIn}
                  className="flex items-start gap-3 rounded-2xl border border-[#991B1B]/40 bg-[#FEE2E2] p-3.5 text-[#991B1B]"
                >
                  <XCircle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-extrabold text-[#7F1D1D]">{title}</span>
                      <span className="rounded-full bg-[#991B1B] px-2 py-0.5 text-[11px] font-extrabold text-white">
                        {rule.severity}
                      </span>
                    </div>
                    <span className="mt-1 inline-block rounded-md bg-white/75 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#991B1B]">
                      {rule.code}
                    </span>
                    <p className="mt-1.5 text-sm font-semibold leading-relaxed text-[#450A0A] sm:text-base">
                      {rule.detail}
                    </p>
                  </div>
                </m.li>
              )
            })}
          </m.ul>
        )}
      </div>

      {result.safe_alternative_urls.length > 0 && (
        <m.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.18 }}
          className="rounded-4xl border-2 border-[#065F46] bg-[#D1FAE5]/95 p-5 text-[#065F46] shadow-float backdrop-blur-xl"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#065F46] px-3 py-1 text-xs font-extrabold text-white">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.safeAltBadge}</span>
          </span>
          <h3 className="mt-3 text-lg font-extrabold">{copy.safeAltTitle}</h3>
          <p className="mt-1 text-sm font-medium text-[#064E3B] sm:text-base">
            {copy.safeAltSubtitle}
          </p>
          <div className="mt-3.5 flex flex-col gap-2.5">
            {result.safe_alternative_urls.map((url) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open verified official portal ${url}`}
                className="inline-flex min-h-[56px] items-center justify-between gap-2 rounded-full border-2 border-[#065F46] bg-white/95 px-5 text-base font-extrabold text-[#065F46] transition-colors hover:bg-[#ECFDF5]"
              >
                <span className="truncate">{url}</span>
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            ))}
          </div>
        </m.div>
      )}
    </m.div>
  )
}
