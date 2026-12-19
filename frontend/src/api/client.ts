import type {
  DocumentVerifyResponse,
  HealthResponse,
  IntakeResponse,
  LanguageCode,
  PackGenerateRequest,
  PackGenerateResponse,
  ProgramRegistry,
  ScamCheckResponse,
} from '../types/api'

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')
const apiUrl = (path: string) => `${API_BASE}${path}`

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`
    try {
      const body = (await response.json()) as { detail?: unknown }
      if (typeof body.detail === 'string') {
        detail = body.detail
      } else if (Array.isArray(body.detail)) {
        detail = body.detail
          .map((item) =>
            typeof item === 'object' && item !== null && 'msg' in item
              ? String((item as { msg: unknown }).msg)
              : JSON.stringify(item),
          )
          .join('; ')
      }
    } catch {
      // Keep default error detail if response body is not JSON.
    }
    throw new Error(detail)
  }
  return (await response.json()) as T
}

export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch(apiUrl('/api/health'))
  return parseJsonOrThrow<HealthResponse>(response)
}

export async function fetchPrograms(): Promise<ProgramRegistry> {
  const response = await fetch(apiUrl('/api/programs'))
  return parseJsonOrThrow<ProgramRegistry>(response)
}

export async function submitVoiceIntake(params: {
  sessionId: string
  language: LanguageCode
  text?: string
  audioBlob?: Blob
}): Promise<IntakeResponse> {
  if (params.audioBlob) {
    const form = new FormData()
    form.append('session_id', params.sessionId)
    form.append('language', params.language)
    if (params.text && params.text.trim()) {
      form.append('text', params.text.trim())
    }
    const mime = (params.audioBlob.type || '').toLowerCase()
    const ext = mime.includes('mp4')
      ? 'm4a'
      : mime.includes('ogg')
        ? 'ogg'
        : mime.includes('wav')
          ? 'wav'
          : 'webm'
    form.append('audio', params.audioBlob, `voice_intake.${ext}`)

    const response = await fetch(apiUrl('/api/voice/intake'), {
      method: 'POST',
      body: form,
    })
    return parseJsonOrThrow<IntakeResponse>(response)
  }

  const response = await fetch(apiUrl('/api/voice/intake'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      session_id: params.sessionId,
      language: params.language,
      text: params.text ?? '',
    }),
  })
  return parseJsonOrThrow<IntakeResponse>(response)
}

export async function checkScam(params: {
  messageText?: string
  language: LanguageCode
  flyerImage?: File | null
}): Promise<ScamCheckResponse> {
  if (params.flyerImage) {
    const form = new FormData()
    form.append('language', params.language)
    if (params.messageText && params.messageText.trim()) {
      form.append('message_text', params.messageText.trim())
    }
    form.append('flyer_image', params.flyerImage, params.flyerImage.name)

    const response = await fetch(apiUrl('/api/scam/check'), {
      method: 'POST',
      body: form,
    })
    return parseJsonOrThrow<ScamCheckResponse>(response)
  }

  const response = await fetch(apiUrl('/api/scam/check'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message_text: params.messageText ?? '',
      language: params.language,
    }),
  })
  return parseJsonOrThrow<ScamCheckResponse>(response)
}

export async function verifyDocuments(params: {
  programId: string
  language: LanguageCode
  files: File[]
}): Promise<DocumentVerifyResponse> {
  const form = new FormData()
  form.append('program_id', params.programId)
  form.append('language', params.language)
  for (const file of params.files) {
    form.append('files', file, file.name)
  }

  const response = await fetch(apiUrl('/api/documents/verify'), {
    method: 'POST',
    body: form,
  })
  return parseJsonOrThrow<DocumentVerifyResponse>(response)
}

export async function generateReadinessPack(
  payload: PackGenerateRequest,
): Promise<PackGenerateResponse> {
  const response = await fetch(apiUrl('/api/pack/generate'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return parseJsonOrThrow<PackGenerateResponse>(response)
}

export type TTSSpeakResult =
  | { kind: 'audio'; blob: Blob; source: string | null }
  | { kind: 'web_speech'; source: string | null }

export async function requestSpeechAudio(params: {
  text: string
  language: LanguageCode
  signal?: AbortSignal
}): Promise<TTSSpeakResult> {
  const response = await fetch(apiUrl('/api/tts/speak'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: params.text,
      language: params.language,
    }),
    signal: params.signal,
  })

  if (!response.ok) {
    throw new Error(`TTS request failed with status ${response.status}`)
  }

  const source = response.headers.get('X-TTS-Source')
  const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''
  if (contentType.includes('audio/')) {
    const blob = await response.blob()
    if (blob.size > 0) {
      return { kind: 'audio', blob, source }
    }
  }

  return { kind: 'web_speech', source }
}
