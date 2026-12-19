import { RotateCcw } from 'lucide-react'
import { m } from 'motion/react'
import { staggerList } from '../design/motion'
import { Button } from '../design/ui'
import type { IntakeResponse, ProgramMatch } from '../types/api'
import { VoiceOrb } from './orb/VoiceOrb'
import type { OrbState } from './orb/presets'
import { ProgramCard } from './ProgramCard'

interface ResultsSectionProps {
  response: IntakeResponse
  agencyById: Map<string, string>
  oralStory: string
  onReset: () => void
  onPreparePack: (programId: string, story: string, sessionId: string) => void
}

const ORDER: Record<ProgramMatch['match_status'], number> = {
  ELIGIBLE: 0,
  CONDITIONAL: 1,
  CLOSED_WAITLIST: 2,
  INELIGIBLE: 3,
}

/** Completed eligibility results with a compact "verdict" orb header. */
export function ResultsSection({
  response,
  agencyById,
  oralStory,
  onReset,
  onPreparePack,
}: ResultsSectionProps) {
  const matches = [...response.matches].sort((a, b) => ORDER[a.match_status] - ORDER[b.match_status])
  const hasPositive = matches.some(
    (match) => match.match_status === 'ELIGIBLE' || match.match_status === 'CONDITIONAL',
  )
  const orbState: OrbState = hasPositive ? 'verdict_verified' : 'idle'

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 rounded-4xl bg-stage p-3 pr-4 text-white shadow-glow">
        <VoiceOrb state={orbState} size={96} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-bold leading-tight">Verified Kwara Results</h2>
          <p className="mt-0.5 text-xs font-semibold text-white/80">
            Checked by deterministic rules against the official registry.
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          aria-label="Check another citizen profile"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
        >
          <RotateCcw className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {response.abstained && response.abstention_reason && (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-4xl border-2 border-[#334155] bg-[#E2E8F0] p-5 text-[#0F172A]"
        >
          <p className="text-lg font-extrabold text-[#334155]">UNVERIFIED / OUT-OF-SCOPE REQUEST</p>
          <p className="mt-2 text-base font-medium">{response.abstention_reason}</p>
          {response.official_fallback_urls.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-3">
              {response.official_fallback_urls.map((url) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#065F46] underline"
                >
                  {url}
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      <m.div variants={staggerList} initial="hidden" animate="show" className="space-y-4">
        {matches.map((match) => (
          <ProgramCard
            key={match.program_id}
            match={match}
            agency={agencyById.get(match.program_id)}
            onPreparePack={(programId) =>
              onPreparePack(programId, oralStory || response.transcript, response.session_id)
            }
          />
        ))}
      </m.div>

      <Button type="button" tone="soft" onClick={onReset} className="w-full">
        <RotateCcw className="h-5 w-5" aria-hidden="true" />
        <span>New Check</span>
      </Button>
    </div>
  )
}
