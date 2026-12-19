import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react'
import { m } from 'motion/react'
import { staggerList, tickIn } from '../design/motion'
import type { ProgramMatch } from '../types/api'

/* Status colours are the safety contract (docs/04 §2) — never themed. */
const ROW = 'flex items-start gap-2.5 rounded-2xl border px-3.5 py-2.5 text-sm font-semibold'

/** Deterministic rule trace: rows tick in one by one so the check is visible. */
export function RuleTrace({ match }: { match: ProgramMatch }) {
  return (
    <m.ul
      variants={staggerList}
      initial="hidden"
      animate="show"
      className="mt-3 space-y-2"
      aria-label="Rule trace"
    >
      {match.passed_rules.map((rule) => (
        <m.li
          key={`p-${rule}`}
          variants={tickIn}
          className={`${ROW} border-[#065F46]/30 bg-[#D1FAE5] text-[#065F46]`}
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{rule}</span>
        </m.li>
      ))}
      {match.missing_prerequisites.map((prereq) => (
        <m.li
          key={`m-${prereq}`}
          variants={tickIn}
          className={`${ROW} border-[#92400E]/30 bg-[#FEF3C7] text-[#92400E]`}
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{prereq}</span>
        </m.li>
      ))}
      {match.failed_rules.map((rule) => (
        <m.li
          key={`f-${rule}`}
          variants={tickIn}
          className={`${ROW} border-[#991B1B]/30 bg-[#FEE2E2] text-[#991B1B]`}
        >
          <XCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{rule}</span>
        </m.li>
      ))}
    </m.ul>
  )
}
