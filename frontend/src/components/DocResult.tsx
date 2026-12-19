import { AlertTriangle, CheckCircle2, FileWarning } from 'lucide-react'
import { m } from 'motion/react'
import { Reveal, Surface } from '../design/blocks'
import { staggerList, tickIn } from '../design/motion'
import type { DocumentVerifyResponse } from '../types/api'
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

export function DocResult({ result }: { result: DocumentVerifyResponse }) {
  const badge = overallBadge(result.overall_status)
  return (
    <div className="space-y-4">
      <Reveal>
        <div role="alert" aria-live="assertive" className={`rounded-4xl p-5 shadow-float ${badge.classes}`}>
          <h2 className="text-[1.4rem] font-extrabold leading-tight">{badge.label}</h2>
          <span className="mt-2 inline-block rounded-full bg-white/80 px-3 py-1 text-sm font-extrabold text-[#0F172A]">
            {result.program_name}
          </span>
          <p className="mt-3 text-base font-semibold leading-relaxed">{result.localized_guidance}</p>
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
