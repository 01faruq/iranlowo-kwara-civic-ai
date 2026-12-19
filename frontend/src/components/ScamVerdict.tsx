import { CheckCircle2, ExternalLink, XCircle } from 'lucide-react'
import { m } from 'motion/react'
import { Reveal, Surface } from '../design/blocks'
import { staggerList, tickIn } from '../design/motion'
import type { LanguageCode, ScamCheckResponse } from '../types/api'
import { ScamBanner } from './ScamBanner'

interface ScamVerdictProps {
  result: ScamCheckResponse
  language: LanguageCode
  isVoiceLoading: boolean
  isSpeaking: boolean
  onPlay: () => void
}

export function ScamVerdict({ result, language, isVoiceLoading, isSpeaking, onPlay }: ScamVerdictProps) {
  return (
    <div className="space-y-4">
      <ScamBanner
        result={result}
        language={language}
        isVoiceLoading={isVoiceLoading}
        isSpeaking={isSpeaking}
        onPlay={onPlay}
      />

      <Reveal>
        <Surface>
          <h3 className="text-lg font-bold text-ink">
            Triggered Deterministic Rules ({result.triggered_rules.length})
          </h3>
          {result.triggered_rules.length === 0 ? (
            <div className="mt-3 flex items-center gap-2.5 rounded-2xl bg-[#D1FAE5] p-4 text-base font-bold text-[#065F46]">
              <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
              <span>No scam or phishing rules triggered. Official Kwara domain verified.</span>
            </div>
          ) : (
            <m.ul
              variants={staggerList}
              initial="hidden"
              animate="show"
              className="mt-3 space-y-2.5"
              aria-label="Triggered scam rules"
            >
              {result.triggered_rules.map((rule, idx) => (
                <m.li
                  key={`${rule.code}-${idx}`}
                  variants={tickIn}
                  className="flex items-start gap-3 rounded-2xl border border-[#991B1B]/40 bg-[#FEE2E2] p-3.5 text-[#991B1B]"
                >
                  <XCircle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-extrabold">{rule.code}</span>
                      <span className="rounded-full bg-[#991B1B] px-2 py-0.5 text-xs font-extrabold text-white">
                        {rule.severity}
                      </span>
                    </div>
                    <p className="mt-1 text-base font-semibold text-[#450A0A]">{rule.detail}</p>
                  </div>
                </m.li>
              ))}
            </m.ul>
          )}
        </Surface>
      </Reveal>

      {result.safe_alternative_urls.length > 0 && (
        <Reveal>
          <div className="rounded-4xl border-2 border-[#065F46] bg-[#D1FAE5] p-5 text-[#065F46]">
            <h3 className="text-lg font-extrabold">Verified Official Kwara State Portals (₦0 Free)</h3>
            <p className="mt-1 text-base font-medium text-[#064E3B]">
              Always verify Kwara grants and bursaries only on these official websites:
            </p>
            <div className="mt-3 flex flex-col gap-2.5">
              {result.safe_alternative_urls.map((url) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open verified official portal ${url}`}
                  className="inline-flex min-h-[56px] items-center justify-between gap-2 rounded-full border-2 border-[#065F46] bg-white px-5 text-base font-extrabold hover:bg-[#ECFDF5]"
                >
                  <span className="truncate">{url}</span>
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        </Reveal>
      )}
    </div>
  )
}
