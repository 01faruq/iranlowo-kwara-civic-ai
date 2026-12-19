import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react'
import { m } from 'motion/react'
import { Surface } from '../design/blocks'
import { staggerList, tickIn } from '../design/motion'
import type { ChecklistItem } from '../types/api'

/* Checklist status colours = safety contract, never themed. */
function checklistBadge(status: ChecklistItem['status']) {
  switch (status) {
    case 'READY':
      return { label: 'READY', classes: 'bg-[#D1FAE5] text-[#065F46] border-[#065F46]', Icon: CheckCircle2 }
    case 'WAITLIST':
      return { label: 'WAITLIST', classes: 'bg-[#E2E8F0] text-[#334155] border-[#334155]', Icon: Clock }
    case 'ACTION_NEEDED':
    default:
      return {
        label: 'ACTION NEEDED',
        classes: 'bg-[#FEF3C7] text-[#92400E] border-[#92400E]',
        Icon: AlertTriangle,
      }
  }
}

/** Section B: items tick in one by one. */
export function PackChecklist({ checklist }: { checklist: ChecklistItem[] }) {
  return (
    <Surface className="print-card">
      <h3 className="text-lg font-bold text-ink">Section B — Step-by-Step Readiness Checklist</h3>
      <m.ul
        variants={staggerList}
        initial="hidden"
        animate="show"
        className="mt-3 space-y-2.5"
        aria-label="Application readiness checklist"
      >
        {checklist.map((entry, idx) => {
          const badge = checklistBadge(entry.status)
          const StatusIcon = badge.Icon
          return (
            <m.li
              key={`${entry.item}-${idx}`}
              variants={tickIn}
              className="rounded-2xl border border-line bg-canvas p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-base font-extrabold text-ink">
                  <StatusIcon className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                  {entry.item}
                </span>
                <span className={`rounded-full border px-3 py-1 text-xs font-extrabold ${badge.classes}`}>
                  {badge.label}
                </span>
              </div>
              <p className="mt-2 text-base font-medium text-ink-soft">{entry.action_step}</p>
            </m.li>
          )
        })}
      </m.ul>
    </Surface>
  )
}
