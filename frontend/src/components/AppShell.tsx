import { AnimatePresence, m } from 'motion/react'
import type { ReactNode } from 'react'
import { duration } from '../design/motion'
import type { HealthResponse, LanguageCode } from '../types/api'
import { ShellHeader } from './ShellHeader'
import { StageDemoBar } from './StageDemoBar'
import { TabBar } from './TabBar'
import type { ActiveTab } from './TabBar'
import { WhatsAppTransitionBanner } from './WhatsAppTransitionBanner'

export type { ActiveTab }

interface AppShellProps {
  activeTab: ActiveTab
  onTabChange: (tab: ActiveTab) => void
  language: LanguageCode
  onLanguageChange: (lang: LanguageCode) => void
  health: HealthResponse | null
  onOpenJudgeDrawer: () => void
  children: ReactNode
}

/**
 * Phone-width stage (max 480px). On desktop it floats over a warm atmospheric
 * mesh; every tab uses the same tokens in Daylight and Night.
 */
export function AppShell({
  activeTab,
  onTabChange,
  language,
  onLanguageChange,
  health,
  onOpenJudgeDrawer,
  children,
}: AppShellProps) {
  return (
    <div className="desktop-mesh min-h-dvh text-ink">
      <div className="relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col bg-canvas lg:shadow-[var(--shadow-stage)]">
        <ShellHeader
          language={language}
          onLanguageChange={onLanguageChange}
          health={health}
          onOpenJudgeDrawer={onOpenJudgeDrawer}
        />

        <main className="w-full flex-1 px-4 pb-28 pt-5">
          <WhatsAppTransitionBanner language={language} />
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={activeTab}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: duration.base }}
            >
              {children}
            </m.div>
          </AnimatePresence>
          {/* Clearance so the last card never hides behind the floating tab bar */}
          <div aria-hidden="true" className="h-[calc(5.5rem+env(safe-area-inset-bottom))]" />
        </main>

        <StageDemoBar />
        <TabBar activeTab={activeTab} onTabChange={onTabChange} language={language} />
      </div>
    </div>
  )
}
