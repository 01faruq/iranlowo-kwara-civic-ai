import { Check, CheckCircle2, Copy, ExternalLink, Loader2, Printer, Share2, Volume2 } from 'lucide-react'
import type { DocCheckStatusMeta } from '../context/CitizenSessionContext'
import { AdireHairline } from '../design/AdireHairline'
import { Reveal, Surface, labelClass, textareaClass } from '../design/blocks'
import { Button } from '../design/ui'
import type { PackGenerateResponse, ProgramMatch } from '../types/api'
import { PackChecklist } from './PackChecklist'

interface PackOutputProps {
  pack: PackGenerateResponse
  oralStory: string
  summary: string
  onSummaryChange: (value: string) => void
  copiedSummary: boolean
  copiedWhatsapp: boolean
  onCopySummary: () => void
  onCopyWhatsapp: () => void
  matches?: ProgramMatch[]
  docCheckStatus?: DocCheckStatusMeta
  isVoiceLoading?: boolean
  isSpeaking?: boolean
  onPlayPackReady?: () => void
}

export function PackOutput({
  pack,
  oralStory,
  summary,
  onSummaryChange,
  copiedSummary,
  copiedWhatsapp,
  onCopySummary,
  onCopyWhatsapp,
  matches = [],
  docCheckStatus,
  isVoiceLoading = false,
  isSpeaking = false,
  onPlayPackReady,
}: PackOutputProps) {
  const matchedPositives = matches.filter(
    (m) => m.match_status === 'ELIGIBLE' || m.match_status === 'CONDITIONAL',
  )
  const stallPhotoVerified = Boolean(docCheckStatus?.passedDocTypes.includes('shop_photo'))

  return (
    <div className="space-y-4">
      <Reveal>
        <div className="print-card overflow-hidden rounded-4xl border-2 border-[#065F46] bg-[#D1FAE5] text-[#065F46] shadow-float">
          {/* Subtle Aso-Oke top trim */}
          <AdireHairline className="h-[4px] w-full" />
          <div className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold uppercase tracking-wider">
                Iranlowo Verified Readiness Pack
              </p>
              <span className="inline-block rounded-full bg-[#065F46] px-3 py-1 text-xs font-extrabold text-white">
                ₦0 FREE · Official Kwara Portal
              </span>
            </div>
            <h2 className="mt-1.5 text-[1.4rem] font-extrabold leading-tight text-[#0F172A]">
              {pack.program_name}
            </h2>

            {(matchedPositives.length > 0 || stallPhotoVerified) && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {matchedPositives.map((m) => (
                  <span
                    key={m.program_id}
                    className="inline-flex items-center gap-1 rounded-full border border-[#065F46]/40 bg-white/90 px-2.5 py-1 text-[11px] font-extrabold text-[#065F46]"
                  >
                    <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>
                      {m.program_id === 'kwara_ng_cares_2'
                        ? 'NG-CARES 2.0 · Prepare Now'
                        : m.program_id === 'kwassip_owo_isowo'
                          ? 'KWASSIP Petty Trader Money'
                          : m.program_name}
                    </span>
                  </span>
                ))}
                {stallPhotoVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#065F46]/40 bg-white/90 px-2.5 py-1 text-[11px] font-extrabold text-[#065F46]">
                    <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>Stall Photo Verified (In-Memory)</span>
                  </span>
                )}
              </div>
            )}

            {onPlayPackReady && (
              <button
                type="button"
                onClick={onPlayPackReady}
                disabled={isVoiceLoading}
                className="no-print mt-3 inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#065F46] bg-white px-4 text-xs font-extrabold text-[#065F46] disabled:opacity-60"
              >
                {isVoiceLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Volume2 className={`h-4 w-4 ${isSpeaking ? 'animate-pulse' : ''}`} aria-hidden="true" />
                )}
                <span>{isSpeaking ? 'Stop Closing Voice' : 'Listen to Summary (Yorùbá)'}</span>
              </button>
            )}
          </div>
        </div>
      </Reveal>

      <Reveal>
        <Surface className="print-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold text-ink">Section A — Oral-to-Formal English Summary</h3>
            <button
              type="button"
              onClick={onCopySummary}
              aria-label="Copy formal English summary text"
              className="no-print inline-flex min-h-[48px] items-center gap-2 rounded-full border border-brand/60 bg-brand/10 px-4 text-sm font-extrabold text-brand"
            >
              {copiedSummary ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{copiedSummary ? 'Copied!' : 'Copy Text'}</span>
            </button>
          </div>
          <div className="mt-3 rounded-2xl border border-line bg-canvas p-4">
            <p className="text-xs font-extrabold uppercase tracking-wider text-ink-soft">
              Original Citizen Story
            </p>
            <p className="mt-1.5 text-base font-medium text-ink">{oralStory}</p>
          </div>
          <label htmlFor="formal-english-summary" className={`mt-3 ${labelClass}`}>
            Formal English Summary (Editable)
          </label>
          <textarea
            id="formal-english-summary"
            rows={5}
            value={summary}
            onChange={(e) => onSummaryChange(e.target.value)}
            aria-label="Editable formal English application summary"
            className={`mt-2 ${textareaClass}`}
          />
        </Surface>
      </Reveal>

      <Reveal>
        <PackChecklist checklist={pack.checklist} />
      </Reveal>

      {pack.official_urls.length > 0 && (
        <Reveal>
          <Surface className="print-card">
            <p className="text-sm font-extrabold uppercase tracking-wide text-ink-soft">
              Official Grounded Portals Only
            </p>
            <div className="mt-2 flex flex-col gap-2">
              {pack.official_urls.map((url) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 break-all font-bold text-brand underline"
                >
                  <span>{url}</span>
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
          </Surface>
        </Reveal>
      )}

      <div className="no-print flex flex-col gap-3">
        <Button type="button" onClick={onCopyWhatsapp} aria-label="Copy Pack for WhatsApp" className="w-full text-lg">
          {copiedWhatsapp ? (
            <Check className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Share2 className="h-5 w-5" aria-hidden="true" />
          )}
          <span>{copiedWhatsapp ? 'Copied Pack for WhatsApp!' : 'Copy Pack for WhatsApp'}</span>
        </Button>
        <Button
          type="button"
          tone="soft"
          onClick={() => window.print()}
          aria-label="Print or Save Readiness Pack as PDF"
          className="w-full text-lg"
        >
          <Printer className="h-5 w-5" aria-hidden="true" />
          <span>Print / Save PDF</span>
        </Button>
      </div>
    </div>
  )
}
