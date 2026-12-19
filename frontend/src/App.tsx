import { useCallback, useEffect, useState } from 'react'
import { fetchHealth, fetchPrograms } from './api/client'
import { AppShell } from './components/AppShell'
import { JudgeDrawer } from './components/JudgeDrawer'
import { CitizenSessionProvider, useCitizenSession } from './context/CitizenSessionContext'
import { DocCheck } from './pages/DocCheck'
import { FindHelp } from './pages/FindHelp'
import { ReadinessPack } from './pages/ReadinessPack'
import { ScamShield } from './pages/ScamShield'
import type { HealthResponse, Program } from './types/api'

function IranlowoAppShell() {
  const {
    activeTab,
    setActiveTab,
    language,
    setLanguage,
    setSessionId,
    setOralStory,
    setSelectedProgramId,
  } = useCitizenSession()

  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [healthLoading, setHealthLoading] = useState(false)
  const [programs, setPrograms] = useState<Program[]>([])
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [autoGenerateNonce, setAutoGenerateNonce] = useState(0)

  const loadHealth = useCallback(async () => {
    setHealthLoading(true)
    try {
      const data = await fetchHealth()
      setHealth(data)
    } catch {
      // Keep UI functional even if health endpoint is momentarily unreachable.
    } finally {
      setHealthLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    fetchHealth()
      .then((data) => {
        if (active) setHealth(data)
      })
      .catch(() => {
        // Keep UI functional even if health endpoint is momentarily unreachable.
      })
    fetchPrograms()
      .then((registry) => {
        if (active) setPrograms(registry.programs)
      })
      .catch(() => {
        // Fallback program list is handled inside ReadinessPack & DocCheck.
      })
    return () => {
      active = false
    }
  }, [])

  const handlePreparePackFromMatch = (
    programId: string,
    story: string,
    activeSessionId: string,
  ) => {
    setSelectedProgramId(programId)
    setOralStory(story)
    setSessionId(activeSessionId)
    setActiveTab('my-pack')
    setAutoGenerateNonce((n) => n + 1)
  }

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onTabChange={setActiveTab}
        language={language}
        onLanguageChange={setLanguage}
        health={health}
        onOpenJudgeDrawer={() => setDrawerOpen(true)}
      >
        {activeTab === 'find-help' && (
          <FindHelp
            language={language}
            programs={programs}
            onPreparePack={handlePreparePackFromMatch}
            onOpenScamShield={() => setActiveTab('scam-shield')}
            onOpenDocCheck={() => setActiveTab('doc-check')}
          />
        )}

        {activeTab === 'scam-shield' && <ScamShield language={language} />}

        {activeTab === 'doc-check' && <DocCheck language={language} />}

        {activeTab === 'my-pack' && (
          <ReadinessPack
            language={language}
            programs={programs}
            autoGenerateNonce={autoGenerateNonce}
          />
        )}
      </AppShell>

      <JudgeDrawer
        open={drawerOpen}
        health={health}
        healthLoading={healthLoading}
        onRefreshHealth={() => void loadHealth()}
        onClose={() => setDrawerOpen(false)}
      />
    </>
  )
}

export function App() {
  return (
    <CitizenSessionProvider>
      <IranlowoAppShell />
    </CitizenSessionProvider>
  )
}

export default App
