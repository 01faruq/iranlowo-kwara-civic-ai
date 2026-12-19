import { useEffect, useState } from 'react'
import { generateReadinessPack } from '../api/client'
import type { LanguageCode, PackGenerateResponse } from '../types/api'

interface PackGeneratorOptions {
  language: LanguageCode
  sessionId: string
  selectedProgramId: string
  oralStory: string
  autoGenerateNonce: number
}

interface RunParams {
  programId?: string
  story?: string
  activeSessionId?: string
  activeLanguage?: LanguageCode
}

/** Readiness-pack request lifecycle, copy-to-clipboard state, auto-generate on handoff. */
export function usePackGenerator(opts: PackGeneratorOptions) {
  const { language, sessionId, selectedProgramId, oralStory, autoGenerateNonce } = opts
  const [pack, setPack] = useState<PackGenerateResponse | null>(null)
  const [summary, setSummary] = useState('')
  const [loadingStage, setLoadingStage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copiedSummary, setCopiedSummary] = useState(false)
  const [copiedWhatsapp, setCopiedWhatsapp] = useState(false)

  const run = async (params?: RunParams) => {
    const story = (params?.story ?? oralStory).trim()
    if (!story) {
      setError('Enter your trade or student story first, or click "Load Mama Bilikis Pack".')
      return
    }
    setError(null)
    setLoadingStage('Drafting formal English summary & building deterministic checklist...')
    try {
      const response = await generateReadinessPack({
        session_id: params?.activeSessionId ?? sessionId,
        program_id: params?.programId ?? selectedProgramId,
        oral_story: story,
        language: params?.activeLanguage ?? language,
      })
      setPack(response)
      setSummary(response.formal_english_summary)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate readiness pack.')
    } finally {
      setLoadingStage(null)
    }
  }

  // Auto-generate when arriving from a Find Help result ("Prepare My Readiness Pack").
  useEffect(() => {
    if (autoGenerateNonce === 0 || !oralStory.trim()) return
    let active = true
    generateReadinessPack({
      session_id: sessionId,
      program_id: selectedProgramId,
      oral_story: oralStory.trim(),
      language,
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
  }, [autoGenerateNonce, sessionId, selectedProgramId, oralStory, language])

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
