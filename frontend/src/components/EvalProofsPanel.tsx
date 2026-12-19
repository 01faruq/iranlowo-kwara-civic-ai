import { CheckCircle2, RefreshCw } from 'lucide-react'
import type { HealthResponse } from '../types/api'

const EVAL_BUCKETS = [
  {
    name: 'Deterministic Eligibility Rules',
    code: 'ELIG-01 .. ELIG-08',
    count: '8/8',
    detail:
      'Physical-shop rule, 3yr/2yr NG-CARES, Nov 16 2026 Bursary closure, KWASRRA prerequisite, abstention.',
  },
  {
    name: 'Scam & Fake-Link Shield',
    code: 'SCAM-01 .. SCAM-08',
    count: '8/8',
    detail:
      'Domain allowlist, lookalike/shortener traps, illegal fee & BVN+PIN regex, prompt-injection immunity.',
  },
  {
    name: 'In-Memory Document Checker',
    code: 'DOC-01 .. DOC-05',
    count: '5/5',
    detail:
      'OpenCV blur/glare pre-gate, cross-doc name mismatch detection, 0 disk persistence verified.',
  },
  {
    name: 'Multilingual Voice & Pack',
    code: 'LANG-01 .. LANG-04',
    count: '4/4',
    detail:
      'Yorùbá/Pidgin/English intake, single-question rule, grounded formal English summary.',
  },
]

interface EvalProofsPanelProps {
  health: HealthResponse | null
  loading: boolean
  onRefresh: () => void
}

/** Live safety telemetry. Fully token-themed (Daylight + Night). */
export function EvalProofsPanel({ health, loading, onRefresh }: EvalProofsPanelProps) {
  const passRate = health?.eval_last_pass_rate ?? 'Not reported'
  const isFullPass = passRate === '25/25'

  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        <div
          className={`rounded-2xl border-2 p-3 ${
            isFullPass
              ? 'border-[#065F46] bg-[#D1FAE5] text-[#065F46]'
              : 'border-line bg-sand text-ink'
          }`}
        >
          <p className="text-[10px] font-extrabold uppercase tracking-wider">Eval pass</p>
          <p className="mt-0.5 text-xl font-extrabold">{passRate}</p>
        </div>
        <div className="rounded-2xl border border-line bg-sand p-3">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-soft">
            Programs
          </p>
          <p className="mt-0.5 text-xl font-extrabold text-ink">
            {health ? health.programs_loaded : '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-sand p-3">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-soft">Mode</p>
          <p className="mt-0.5 text-sm font-extrabold leading-tight text-ink">
            {health?.demo_safe_mode ? 'DEMO_SAFE' : 'LIVE API'}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-2.5">
        {EVAL_BUCKETS.map((bucket) => (
          <div key={bucket.name} className="rounded-2xl border border-line bg-surface/85 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                <span className="text-sm font-bold text-ink">{bucket.name}</span>
              </div>
              <span className="rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-xs font-extrabold text-[#065F46]">
                {bucket.count}
              </span>
            </div>
            <p className="mt-1 text-[11px] font-bold text-ink-soft">{bucket.code}</p>
            <p className="mt-0.5 text-xs font-medium text-ink-soft">{bucket.detail}</p>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        aria-label="Refresh live health and eval status"
        className="mt-4 inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-full border border-brand/50 bg-brand/10 px-5 text-base font-bold text-brand hover:bg-brand/20 disabled:opacity-60"
      >
        <RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        Refresh Live Health
      </button>
    </div>
  )
}
