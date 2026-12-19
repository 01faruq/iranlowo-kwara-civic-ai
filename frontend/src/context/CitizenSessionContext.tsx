import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { ActiveTab } from '../components/TabBar'
import { STAGE_JOURNEYS, type StagePersonaId } from '../design/stageJourneys'
import type {
  CitizenProfile,
  DocumentVerifyResponse,
  IntakeResponse,
  InteractionNotice,
  LanguageCode,
  OverallDocumentStatus,
  ProgramMatch,
  ScamCheckResponse,
  ScamVerdict,
} from '../types/api'

export interface ConversationTurn {
  id: string
  role: 'citizen' | 'assistant'
  text: string
  englishGloss?: string | null
  notice?: InteractionNotice
  inputMode?: 'voice' | 'text' | 'chip'
}

/** Non-PII metadata synced from Doc Check (never stores blobs, Files, or holder names). */
export interface DocCheckStatusMeta {
  overallStatus: OverallDocumentStatus | null
  passedDocTypes: string[]
  sharpnessPassed: boolean | null
  glarePassed: boolean | null
  lastCheckedProgramId: string | null
  checkedCount: number
}

export interface ScamStatusMeta {
  lastVerdict: ScamVerdict | null
  riskScore: number | null
}

export interface StageDemoCommand {
  id: number
  personaId: StagePersonaId
  beatIndex: number
  sessionId: string
}

export interface StageDemoState {
  active: boolean
  personaId: StagePersonaId
  beatIndex: number
  roleplayVoice: boolean
  autoPlay: boolean
  autoAdvancing: boolean
  command: StageDemoCommand | null
}

const EMPTY_DOC_META: DocCheckStatusMeta = {
  overallStatus: null,
  passedDocTypes: [],
  sharpnessPassed: null,
  glarePassed: null,
  lastCheckedProgramId: null,
  checkedCount: 0,
}

const EMPTY_SCAM_META: ScamStatusMeta = {
  lastVerdict: null,
  riskScore: null,
}

interface CitizenSessionContextValue {
  sessionId: string
  setSessionId: (id: string) => void
  language: LanguageCode
  setLanguage: (lang: LanguageCode) => void
  activeTab: ActiveTab
  setActiveTab: (tab: ActiveTab) => void
  profile: CitizenProfile | null
  oralStory: string
  setOralStory: (story: string) => void
  fundingGoal: string
  setFundingGoal: (goal: string) => void
  intakeResponse: IntakeResponse | null
  matches: ProgramMatch[]
  selectedProgramId: string
  setSelectedProgramId: (id: string) => void
  docCheckStatus: DocCheckStatusMeta
  scamSummary: ScamStatusMeta
  packSyncVersion: number
  conversation: ConversationTurn[]
  applyIntakeResponse: (
    resp: IntakeResponse,
    appendToStory?: boolean,
    inputMode?: 'voice' | 'text' | 'chip',
  ) => void
  recordDocCheckResult: (resp: DocumentVerifyResponse) => void
  recordScamResult: (resp: ScamCheckResponse) => void
  resetSession: (nextSessionId?: string) => void
  stageDemo: StageDemoState
  startStageDemo: (personaId: StagePersonaId, startBeatIndex?: number, enableAutoPlay?: boolean) => void
  jumpToStageBeat: (personaId: StagePersonaId, beatIndex: number) => void
  advanceStageDemo: () => void
  notifyDemoBeatDone: (cmdId: number) => void
  setAutoPlay: (enabled: boolean) => void
  setRoleplayVoice: (enabled: boolean) => void
  exitStageDemo: () => void
  clearDemoCommand: (id: number) => void
}

const CitizenSessionContext = createContext<CitizenSessionContextValue | null>(null)

export function CitizenSessionProvider({ children }: { children: ReactNode }) {
  const [sessionId, setSessionId] = useState(() => `sess_${Date.now()}`)
  const [language, setLanguage] = useState<LanguageCode>('yo')
  const [activeTab, setActiveTab] = useState<ActiveTab>('find-help')
  const [profile, setProfile] = useState<CitizenProfile | null>(null)
  const [oralStory, setOralStory] = useState('')
  const [fundingGoal, setFundingGoalState] = useState('')
  const [intakeResponse, setIntakeResponse] = useState<IntakeResponse | null>(null)
  const [selectedProgramId, setSelectedProgramId] = useState('kwara_ng_cares_2')
  const [docCheckStatus, setDocCheckStatus] = useState<DocCheckStatusMeta>(EMPTY_DOC_META)
  const [scamSummary, setScamSummary] = useState<ScamStatusMeta>(EMPTY_SCAM_META)
  const [packSyncVersion, setPackSyncVersion] = useState(0)
  const [conversation, setConversation] = useState<ConversationTurn[]>([])

  const [stageDemo, setStageDemo] = useState<StageDemoState>({
    active: false,
    personaId: 'mamaBilikis',
    beatIndex: 0,
    roleplayVoice: true,
    autoPlay: true,
    autoAdvancing: false,
    command: null,
  })

  const autoAdvanceTimerRef = useRef<number | null>(null)
  const lastCompletedCmdRef = useRef<number | null>(null)
  const advanceRef = useRef<() => void>(() => undefined)

  const clearAutoAdvanceTimer = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current)
      autoAdvanceTimerRef.current = null
    }
  }, [])

  useEffect(() => () => clearAutoAdvanceTimer(), [clearAutoAdvanceTimer])

  const applyIntakeResponse = useCallback(
    (
      resp: IntakeResponse,
      appendToStory = true,
      inputMode: 'voice' | 'text' | 'chip' = 'text',
    ) => {
      setIntakeResponse(resp)
      setProfile(resp.extracted_profile)
      if (resp.extracted_profile.funding_goal) {
        setFundingGoalState(resp.extracted_profile.funding_goal)
      }
      const notice: InteractionNotice = resp.interaction_notice ?? 'ok'
      const isEdgeTurn =
        notice === 'out_of_context' ||
        notice === 'unclear_audio' ||
        notice === 'greeting' ||
        notice === 'scam_redirect'

      if (appendToStory && resp.transcript && !isEdgeTurn) {
        setOralStory((prev) => (prev ? `${prev} ${resp.transcript}` : resp.transcript))
      }

      const turnStamp = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      const newTurns: ConversationTurn[] = []
      if (resp.transcript && resp.transcript.trim()) {
        newTurns.push({
          id: `u_${turnStamp}`,
          role: 'citizen',
          text: resp.transcript.trim(),
          inputMode,
        })
      }
      if (resp.status === 'NEEDS_MORE_INFO' && resp.next_question_localized) {
        newTurns.push({
          id: `a_${turnStamp}`,
          role: 'assistant',
          text: resp.next_question_localized,
          englishGloss: resp.next_question_english ?? resp.english_gloss ?? null,
          notice,
        })
      } else if (
        resp.status === 'COMPLETE' &&
        (resp.spoken_summary_localized ?? resp.spoken_summary_english)
      ) {
        newTurns.push({
          id: `a_${turnStamp}`,
          role: 'assistant',
          text: resp.spoken_summary_localized ?? resp.spoken_summary_english ?? '',
          englishGloss: resp.spoken_summary_english ?? resp.english_gloss ?? null,
          notice: 'ok',
        })
      }
      if (newTurns.length > 0) {
        setConversation((prev) => [...prev, ...newTurns].slice(-20))
      }

      if (resp.status === 'COMPLETE' && resp.matches.length > 0) {
        const preferred =
          resp.matches.find((m) => m.program_id === 'kwara_bursary_2026' && m.match_status === 'CLOSED_WAITLIST') ??
          resp.matches.find((m) => m.program_id === 'kwara_ng_cares_2' && m.match_status !== 'INELIGIBLE') ??
          resp.matches.find((m) => m.match_status === 'ELIGIBLE' || m.match_status === 'CONDITIONAL')
        if (preferred) {
          setSelectedProgramId(preferred.program_id)
        }
        setPackSyncVersion((v) => v + 1)
      }
    },
    [],
  )

  const setFundingGoal = useCallback((goal: string) => {
    setFundingGoalState(goal)
    setProfile((prev) => (prev ? { ...prev, funding_goal: goal || null } : prev))
    setPackSyncVersion((v) => v + 1)
  }, [])

  const recordDocCheckResult = useCallback((resp: DocumentVerifyResponse) => {
    const passedTypes = resp.files
      .filter((f) => f.quality_check.passed && f.doc_type && f.doc_type !== 'unknown')
      .map((f) => f.doc_type as string)
    const anyPassed = resp.files.some((f) => f.quality_check.passed)
    const allPassedSharp = resp.files.every((f) => f.quality_check.issue !== 'TOO_BLURRY')
    const allPassedGlare = resp.files.every((f) => f.quality_check.issue !== 'OVEREXPOSED_GLARE')

    setDocCheckStatus((prev) => {
      const mergedTypes = Array.from(new Set([...prev.passedDocTypes, ...passedTypes]))
      return {
        overallStatus: resp.overall_status,
        passedDocTypes: mergedTypes,
        sharpnessPassed: anyPassed ? allPassedSharp : false,
        glarePassed: anyPassed ? allPassedGlare : false,
        lastCheckedProgramId: resp.program_id,
        checkedCount: prev.checkedCount + 1,
      }
    })
    setPackSyncVersion((v) => v + 1)
  }, [])

  const recordScamResult = useCallback((resp: ScamCheckResponse) => {
    setScamSummary({
      lastVerdict: resp.verdict,
      riskScore: resp.risk_score,
    })
  }, [])

  const resetSession = useCallback((nextSessionId?: string) => {
    setSessionId(nextSessionId ?? `sess_${Date.now()}`)
    setProfile(null)
    setOralStory('')
    setFundingGoalState('')
    setIntakeResponse(null)
    setSelectedProgramId('kwara_ng_cares_2')
    setDocCheckStatus(EMPTY_DOC_META)
    setScamSummary(EMPTY_SCAM_META)
    setPackSyncVersion(0)
    setConversation([])
  }, [])

  const startStageDemo = useCallback(
    (personaId: StagePersonaId, startBeatIndex = 0, enableAutoPlay = true) => {
      clearAutoAdvanceTimer()
      lastCompletedCmdRef.current = null
      const journey = STAGE_JOURNEYS[personaId]
      const clampedIdx = Math.max(0, Math.min(startBeatIndex, journey.beats.length - 1))
      const beat = journey.beats[clampedIdx]
      const cmdId = Date.now()
      const nextSid = `demo_${personaId}_${cmdId}`

      resetSession(nextSid)
      setLanguage(journey.language)
      setSelectedProgramId(beat.programId ?? journey.defaultProgramId)
      if (clampedIdx > 0 && journey.defaultStory) {
        setOralStory(beat.packStory ?? journey.defaultStory)
      }
      if (beat.packGoal) {
        setFundingGoalState(beat.packGoal)
      }
      setActiveTab(beat.targetTab)
      setStageDemo((prev) => ({
        active: true,
        personaId,
        beatIndex: clampedIdx,
        roleplayVoice: prev.roleplayVoice,
        autoPlay: enableAutoPlay,
        autoAdvancing: false,
        command: { id: cmdId, personaId, beatIndex: clampedIdx, sessionId: nextSid },
      }))
    },
    [clearAutoAdvanceTimer, resetSession],
  )

  const jumpToStageBeat = useCallback(
    (personaId: StagePersonaId, beatIndex: number) => {
      clearAutoAdvanceTimer()
      lastCompletedCmdRef.current = null
      const journey = STAGE_JOURNEYS[personaId]
      const clampedIdx = Math.max(0, Math.min(beatIndex, journey.beats.length - 1))
      const beat = journey.beats[clampedIdx]
      const cmdId = Date.now()
      const needsFresh = stageDemo.personaId !== personaId || Boolean(beat.freshSession)
      const nextSid = needsFresh ? `demo_${personaId}_${cmdId}` : sessionId

      if (needsFresh) {
        resetSession(nextSid)
      }
      setLanguage(journey.language)
      setSelectedProgramId(beat.programId ?? journey.defaultProgramId)
      if (beat.packStory) {
        setOralStory(beat.packStory)
      } else if (!oralStory && clampedIdx > 0 && journey.defaultStory) {
        setOralStory(journey.defaultStory)
      }
      if (beat.packGoal) {
        setFundingGoalState(beat.packGoal)
      }
      setActiveTab(beat.targetTab)
      setStageDemo((prev) => ({
        active: true,
        personaId,
        beatIndex: clampedIdx,
        roleplayVoice: prev.roleplayVoice,
        autoPlay: false,
        autoAdvancing: false,
        command: { id: cmdId, personaId, beatIndex: clampedIdx, sessionId: nextSid },
      }))
    },
    [clearAutoAdvanceTimer, oralStory, resetSession, sessionId, stageDemo.personaId],
  )

  const advanceStageDemo = useCallback(() => {
    clearAutoAdvanceTimer()
    const journey = STAGE_JOURNEYS[stageDemo.personaId]
    const nextIdx = stageDemo.beatIndex + 1
    if (nextIdx >= journey.beats.length) {
      startStageDemo(stageDemo.personaId, 0, true)
      return
    }
    const nextBeat = journey.beats[nextIdx]
    const cmdId = Date.now()
    const nextSid = nextBeat.freshSession ? `demo_${stageDemo.personaId}_${cmdId}` : sessionId
    if (nextBeat.freshSession) {
      resetSession(nextSid)
    }
    setLanguage(journey.language)
    if (nextBeat.programId) {
      setSelectedProgramId(nextBeat.programId)
    }
    if (nextBeat.packStory && !oralStory) {
      setOralStory(nextBeat.packStory)
    }
    if (nextBeat.packGoal && !fundingGoal) {
      setFundingGoalState(nextBeat.packGoal)
    }
    setActiveTab(nextBeat.targetTab)
    setStageDemo((prev) => ({
      ...prev,
      active: true,
      beatIndex: nextIdx,
      autoAdvancing: false,
      command: { id: cmdId, personaId: prev.personaId, beatIndex: nextIdx, sessionId: nextSid },
    }))
  }, [
    clearAutoAdvanceTimer,
    fundingGoal,
    oralStory,
    resetSession,
    sessionId,
    stageDemo.beatIndex,
    stageDemo.personaId,
    startStageDemo,
  ])

  useEffect(() => {
    advanceRef.current = advanceStageDemo
  }, [advanceStageDemo])

  const notifyDemoBeatDone = useCallback(
    (cmdId: number) => {
      if (!stageDemo.active || !stageDemo.autoPlay || lastCompletedCmdRef.current === cmdId) {
        return
      }
      const journey = STAGE_JOURNEYS[stageDemo.personaId]
      if (stageDemo.beatIndex >= journey.beats.length - 1) {
        lastCompletedCmdRef.current = cmdId
        clearAutoAdvanceTimer()
        setStageDemo((prev) => ({ ...prev, autoPlay: false, autoAdvancing: false }))
        return
      }
      lastCompletedCmdRef.current = cmdId
      clearAutoAdvanceTimer()
      setStageDemo((prev) => ({ ...prev, autoAdvancing: true }))
      autoAdvanceTimerRef.current = window.setTimeout(() => {
        autoAdvanceTimerRef.current = null
        advanceRef.current()
      }, 1400)
    },
    [clearAutoAdvanceTimer, stageDemo.active, stageDemo.autoPlay, stageDemo.beatIndex, stageDemo.personaId],
  )

  const setAutoPlay = useCallback(
    (enabled: boolean) => {
      if (!enabled) {
        clearAutoAdvanceTimer()
      }
      setStageDemo((prev) => ({ ...prev, autoPlay: enabled, autoAdvancing: false }))
    },
    [clearAutoAdvanceTimer],
  )

  const setRoleplayVoice = useCallback((enabled: boolean) => {
    setStageDemo((prev) => ({ ...prev, roleplayVoice: enabled }))
  }, [])

  const exitStageDemo = useCallback(() => {
    clearAutoAdvanceTimer()
    setStageDemo((prev) => ({ ...prev, active: false, autoAdvancing: false, command: null }))
  }, [clearAutoAdvanceTimer])

  const clearDemoCommand = useCallback((id: number) => {
    setStageDemo((prev) => (prev.command?.id === id ? { ...prev, command: null } : prev))
  }, [])

  const value = useMemo<CitizenSessionContextValue>(
    () => ({
      sessionId,
      setSessionId,
      language,
      setLanguage,
      activeTab,
      setActiveTab,
      profile,
      oralStory,
      setOralStory,
      fundingGoal,
      setFundingGoal,
      intakeResponse,
      matches: intakeResponse?.matches ?? [],
      selectedProgramId,
      setSelectedProgramId,
      docCheckStatus,
      scamSummary,
      packSyncVersion,
      conversation,
      applyIntakeResponse,
      recordDocCheckResult,
      recordScamResult,
      resetSession,
      stageDemo,
      startStageDemo,
      jumpToStageBeat,
      advanceStageDemo,
      notifyDemoBeatDone,
      setAutoPlay,
      setRoleplayVoice,
      exitStageDemo,
      clearDemoCommand,
    }),
    [
      sessionId,
      language,
      activeTab,
      profile,
      oralStory,
      fundingGoal,
      setFundingGoal,
      intakeResponse,
      selectedProgramId,
      docCheckStatus,
      scamSummary,
      packSyncVersion,
      conversation,
      applyIntakeResponse,
      recordDocCheckResult,
      recordScamResult,
      resetSession,
      stageDemo,
      startStageDemo,
      jumpToStageBeat,
      advanceStageDemo,
      notifyDemoBeatDone,
      setAutoPlay,
      setRoleplayVoice,
      exitStageDemo,
      clearDemoCommand,
    ],
  )

  return <CitizenSessionContext.Provider value={value}>{children}</CitizenSessionContext.Provider>
}

export function useCitizenSession(): CitizenSessionContextValue {
  const ctx = useContext(CitizenSessionContext)
  if (!ctx) {
    throw new Error('useCitizenSession must be used inside <CitizenSessionProvider>.')
  }
  return ctx
}
