import { useCallback, useEffect, useState } from 'react'
import { generateReadinessPack } from '../api/client'
import type { LanguageCode, PackGenerateResponse } from '../types/api'

interface PackGeneratorOptions {
  language: LanguageCode
  sessionId: string
  selectedProgramId: string
  oralStory: string
  fundingGoal?: string
  verifiedDocTypes?: string[]
  syncVersion?: number
  skipAutoSync?: boolean
  autoGenerateNonce: number
}

interface RunParams {
  programId?: string
  story?: string
  fundingGoal?: string
  verifiedDocTypes?: string[]
  activeSessionId?: string
  activeLanguage?: LanguageCode
}

/** Readiness-pack request lifecycle with live cross-tab sync for fundingGoal + Doc Check metadata. */
export function usePackGenerator(opts: PackGeneratorOptions) {
  const {
    language,
    sessionId,
    selectedProgramId,
    oralStory,
    fundingGoal = '',
    verifiedDocTypes = [],
    syncVersion = 0,
    skipAutoSync = false,
    autoGenerateNonce,
  } = opts
  const [pack, setPack] = useState<PackGenerateResponse | null>(null)
  const [summary, setSummary] = useState('')
  const [loadingStage, setLoadingStage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copiedSummary, setCopiedSummary] = useState(false)
  const [copiedWhatsapp, setCopiedWhatsapp] = useState(false)

  const docTypesKey = verifiedDocTypes.join(',')

  const run = useCallback(
    async (params?: RunParams) => {
      const story = (params?.story ?? oralStory).trim()
      if (!story) {
        setError('Enter your trade or student story first, or click "Load Mama Bilikis Pack".')
        return
      }
      setError(null)
      setLoadingStage('Drafting formal English summary & syncing deterministic checklist...')
      const goalVal = (params?.fundingGoal ?? fundingGoal).trim()
      const docTypes = params?.verifiedDocTypes ?? verifiedDocTypes
      try {
        const response = await generateReadinessPack({
          session_id: params?.activeSessionId ?? sessionId,
          program_id: params?.programId ?? selectedProgramId,
          oral_story: story,
          language: params?.activeLanguage ?? language,
          funding_goal: goalVal || null,
          verified_doc_types: docTypes,
        })
        setPack(response)
        setSummary(response.formal_english_summary)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to generate readiness pack.')
      } finally {
        setLoadingStage(null)
      }
    },
    [fundingGoal, language, oralStory, selectedProgramId, sessionId, verifiedDocTypes],
  )

  // Auto-generate when arriving from Find Help OR when cross-tab context syncs (Doc Check / fundingGoal).
  useEffect(() => {
    if (skipAutoSync || (autoGenerateNonce === 0 && syncVersion === 0) || !oralStory.trim()) return
    let active = true
    const goalVal = fundingGoal.trim()
    const docTypes = docTypesKey ? docTypesKey.split(',') : []
    generateReadinessPack({
      session_id: sessionId,
      program_id: selectedProgramId,
      oral_story: oralStory.trim(),
      language,
      funding_goal: goalVal || null,
      verified_doc_types: docTypes,
    })
      .then((response) => {
        if (!active) return
        setPack(response)
        setSummary(response.formal_english_summary)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Unable to generate readiness pack.')
      })
    return () => {
      active = false
    }
  }, [skipAutoSync, autoGenerateNonce, syncVersion, sessionId, selectedProgramId, oralStory, fundingGoal, docTypesKey, language])

  const copy = async (text: string, which: 'summary' | 'whatsapp') => {
    try {
      await navigator.clipboard.writeText(text)
      const setCopied = which === 'summary' ? setCopiedSummary : setCopiedWhatsapp
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      setError('Clipboard access was blocked by the browser. Please select and copy manually.')
    }
  }

  return {
    pack,
    summary,
    setSummary,
    loadingStage,
    error,
    copiedSummary,
    copiedWhatsapp,
    run,
    copy,
  }
}
