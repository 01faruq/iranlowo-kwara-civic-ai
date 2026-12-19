import { useState } from 'react'
import { submitVoiceIntake } from '../api/client'
import type { IntakeResponse, LanguageCode } from '../types/api'

interface IntakeParams {
  activeSessionId: string
  activeLanguage: LanguageCode
  text?: string
  audioBlob?: Blob
  appendToStory?: boolean
}

interface UseIntakeOptions {
  oralStory: string
  onOralStoryChange: (story: string) => void
}

/** Intake request lifecycle (loading stage, error, latest response). */
export function useIntake({ oralStory, onOralStoryChange }: UseIntakeOptions) {
  const [response, setResponse] = useState<IntakeResponse | null>(null)
  const [loadingStage, setLoadingStage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const run = async (params: IntakeParams) => {
    setError(null)
    setLoadingStage(
      params.audioBlob
        ? 'Transcribing voice & checking Kwara rules...'
        : 'Extracting profile & running deterministic Kwara rules...',
    )
    try {
      const next = await submitVoiceIntake({
        sessionId: params.activeSessionId,
        language: params.activeLanguage,
        text: params.text,
        audioBlob: params.audioBlob,
      })
      setResponse(next)
      if (params.appendToStory !== false && next.transcript) {
        onOralStoryChange(oralStory ? `${oralStory} ${next.transcript}` : next.transcript)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach intake service.')
    } finally {
      setLoadingStage(null)
    }
  }

  const clear = () => {
    setResponse(null)
    setError(null)
  }

  return { response, loadingStage, error, run, clear }
}
