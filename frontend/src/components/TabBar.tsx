import { Briefcase, FileCheck2, Mic, ShieldAlert } from 'lucide-react'
import { m } from 'motion/react'
import { spring } from '../design/motion'
import { SHELL_COPY } from '../i18n/copy'
import type { LanguageCode } from '../types/api'

export type ActiveTab = 'find-help' | 'scam-shield' | 'doc-check' | 'my-pack'

const TABS: {
  id: ActiveTab
  label: string
  ariaLabel: string
  icon: typeof Mic
}[] = [
  { id: 'find-help', label: 'Find Help', ariaLabel: 'Find Help — Voice Civic Navigator', icon: Mic },
  {
    id: 'scam-shield',
    label: 'Scam Shield',
    ariaLabel: 'Scam Shield — Fake Grant and Link Checker',
    icon: ShieldAlert,
  },
  {
    id: 'doc-check',
    label: 'Doc Check',
    ariaLabel: 'Doc Check — Pre-Submission Document Verifier',
    icon: FileCheck2,
  },
  {
    id: 'my-pack',
    label: 'My Pack',
    ariaLabel: 'My Pack — Readiness Checklist and Summary',
    icon: Briefcase,
  },
]

interface TabBarProps {
  activeTab: ActiveTab
  onTabChange: (tab: ActiveTab) => void
  language: LanguageCode
  /** Dark glass variant used while the Voice Stage is active. */
  onStage?: boolean
}

/** Floating pill tab bar, constrained to the phone-width stage on desktop. */
export function TabBar({ activeTab, onTabChange, language, onStage = false }: TabBarProps) {
  return (
    <nav
      aria-label="Primary app navigation"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div
        className={`pointer-events-auto grid w-full max-w-[456px] grid-cols-4 gap-1 rounded-full border p-1.5 shadow-float backdrop-blur-xl transition-colors ${
          onStage ? 'border-white/15 bg-[#0b1328]/80' : 'border-line bg-surface/90'
        }`}
      >
        {TABS.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          const idle = onStage ? 'text-white/90 hover:bg-white/10' : 'text-ink hover:bg-sand'
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              aria-label={tab.ariaLabel}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-[60px] flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[11px] font-bold transition-colors ${
                isActive ? 'text-on-brand' : idle
              }`}
            >
              {isActive && (
                <m.span
                  layoutId="tab-pill"
                  transition={spring.snappy}
                  className="absolute inset-0 rounded-full bg-brand shadow-sm"
                />
              )}
              <Icon className="relative h-6 w-6" aria-hidden="true" />
              <span className="relative text-center leading-tight">
                {SHELL_COPY[language].tabs[tab.id]}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
