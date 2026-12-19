import { ArrowRight, BadgeCheck, ChevronDown, ExternalLink } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useState } from 'react'
import { riseIn, spring } from '../design/motion'
import { Button } from '../design/ui'
import type { MatchStatus, ProgramMatch } from '../types/api'
import { RuleTrace } from './RuleTrace'

interface ProgramCardProps {
  match: ProgramMatch
  agency?: string
  onPreparePack: (programId: string) => void
}

/* Status colours are the safety contract (docs/04 §2) — never themed. */
function getStatusBadgeConfig(status: MatchStatus, programStatus: string) {
  switch (status) {
    case 'ELIGIBLE':
      return {
        label: 'ELIGIBLE',
        classes: 'border-2 border-[#065F46] bg-[#D1FAE5] text-[#065F46]',
        edge: 'bg-[#065F46]',
      }
    case 'CONDITIONAL':
      return {
        label: 'CONDITIONAL',
        classes: 'border-2 border-[#92400E] bg-[#FEF3C7] text-[#92400E]',
        edge: 'bg-[#92400E]',
      }
    case 'CLOSED_WAITLIST':
      return {
        label: programStatus === 'CLOSED' ? 'CLOSED (WAITLIST)' : 'CLOSED / WAITLIST',
        classes: 'border-2 border-[#991B1B] bg-[#FEE2E2] text-[#991B1B]',
        edge: 'bg-[#991B1B]',
      }
    case 'INELIGIBLE':
    default:
      return {
        label: 'NOT ELIGIBLE',
        classes: 'border-2 border-[#334155] bg-[#E2E8F0] text-[#334155]',
        edge: 'bg-[#334155]',
      }
  }
}

export function ProgramCard({ match, agency, onPreparePack }: ProgramCardProps) {
  const [traceOpen, setTraceOpen] = useState(
    match.match_status === 'ELIGIBLE' ||
      match.match_status === 'CONDITIONAL' ||
      match.match_status === 'CLOSED_WAITLIST',
  )
  const badge = getStatusBadgeConfig(match.match_status, match.program_status)

  return (
    <m.article
      variants={riseIn}
      className="relative overflow-hidden rounded-4xl border border-line bg-surface p-5 pl-6 shadow-float"
    >
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1.5 ${badge.edge}`} />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <span
            className={`inline-block rounded-full px-3.5 py-1 text-sm font-extrabold tracking-wide ${badge.classes}`}
          >
            {badge.label}
          </span>
          <h3 className="pt-1 font-display text-xl font-bold leading-snug text-ink">
            {match.program_name}
          </h3>
          {agency && <p className="text-sm font-semibold text-ink-soft">{agency}</p>}
        </div>
        <span className="rounded-full border border-gold/70 bg-[#FEF3C7] px-3 py-1.5 text-sm font-extrabold text-[#6B4100]">
          Fee: ₦{match.fee_ngn} (FREE)
        </span>
      </div>

      <p className="mt-3 rounded-2xl bg-sand p-3.5 text-base font-medium text-ink">
        {match.status_note}
      </p>

      <div className="mt-4">
        <button
          type="button"
          onClick={() => setTraceOpen((prev) => !prev)}
          aria-expanded={traceOpen}
          aria-label={`Toggle deterministic rule trace for ${match.program_name}`}
          className="flex min-h-[56px] w-full items-center justify-between rounded-full border border-line bg-canvas px-5 text-left text-base font-bold text-ink hover:bg-sand"
        >
          <span>Why this matched (Rule Trace)</span>
          <m.span animate={{ rotate: traceOpen ? 180 : 0 }} transition={spring.snappy}>
            <ChevronDown className="h-5 w-5 shrink-0" aria-hidden="true" />
          </m.span>
        </button>

        <AnimatePresence initial={false}>
          {traceOpen && (
            <m.div
              key="trace"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={spring.soft}
              className="overflow-hidden"
            >
              <RuleTrace match={match} />
            </m.div>
          )}
        </AnimatePresence>
      </div>

      {/* Mandatory grounding footer + Readiness Pack CTA */}
      <div className="mt-5 space-y-4 border-t border-line pt-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold text-ink-soft">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sand px-3 py-1 text-ink">
            <BadgeCheck className="h-4 w-4 text-brand" aria-hidden="true" />
            Verified: {match.last_verified}
          </span>
          {match.official_urls.map((url) => {
            let label = 'Official Portal'
            try {
              label = new URL(url).hostname
            } catch {
              label = url
            }
            return (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open official portal ${url}`}
                className="inline-flex items-center gap-1 rounded-full bg-[#D1FAE5]/70 px-3 py-1 font-bold text-[#065F46] underline decoration-2 underline-offset-2 hover:bg-[#A7F3D0]"
              >
                <span>{label}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            )
          })}
        </div>

        <Button
          type="button"
          onClick={() => onPreparePack(match.program_id)}
          aria-label={`Prepare My Readiness Pack for ${match.program_name}`}
          className="w-full"
        >
          <span>Prepare My Readiness Pack</span>
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </Button>
      </div>
    </m.article>
  )
}
