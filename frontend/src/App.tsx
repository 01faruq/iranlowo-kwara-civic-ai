import { useCallback, useEffect, useState } from 'react'
import { fetchHealth, fetchPrograms } from './api/client'
import { AppShell, type ActiveTab } from './components/AppShell'
import { JudgeDrawer } from './components/JudgeDrawer'
import type { DemoPersonaKey } from './components/JudgeDrawer'
import { DocCheck } from './pages/DocCheck'
import { FindHelp } from './pages/FindHelp'
import { ReadinessPack } from './pages/ReadinessPack'
import { ScamShield } from './pages/ScamShield'
import type { HealthResponse, LanguageCode, Program } from './types/api'

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('find-help')
  const [language, setLanguage] = useState<LanguageCode>('yo')
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [healthLoading, setHealthLoading] = useState(false)
  const [programs, setPrograms] = useState<Program[]>([])
  const [drawerOpen, setDrawerOpen] = useState(false)
  // Persona picked from the Judge drawer -> consumed by FindHelp (nonce-keyed).
  const [demoRequest, setDemoRequest] = useState<{ key: DemoPersonaKey; nonce: number } | null>(null)

  // Shared citizen intake -> readiness pack state
  const [sessionId, setSessionId] = useState(() => `sess_${Date.now()}`)
  const [oralStory, setOralStory] = useState('')
  const [selectedProgramId, setSelectedProgramId] = useState('kwara_ng_cares_2')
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

  const handlePickPersona = (key: DemoPersonaKey) => {
    setActiveTab('find-help')
    setDemoRequest((prev) => ({ key, nonce: (prev?.nonce ?? 0) + 1 }))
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
            onLanguageChange={setLanguage}
            programs={programs}
            sessionId={sessionId}
            onSessionIdChange={setSessionId}
            oralStory={oralStory}
            onOralStoryChange={setOralStory}
            onPreparePack={handlePreparePackFromMatch}
            onOpenDocCheck={() => setActiveTab('doc-check')}
            demoRequest={demoRequest}
          />
        )}

        {activeTab === 'scam-shield' && <ScamShield language={language} />}

        {activeTab === 'doc-check' && <DocCheck language={language} />}

        {activeTab === 'my-pack' && (
          <ReadinessPack
            language={language}
            programs={programs}
            sessionId={sessionId}
            selectedProgramId={selectedProgramId}
            onSelectedProgramIdChange={setSelectedProgramId}
            oralStory={oralStory}
            onOralStoryChange={setOralStory}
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
        onPickPersona={handlePickPersona}
      />
    </>
  )
}

export default App
