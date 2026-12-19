import { getAudioContextCtor } from './spectrum'

export interface ManagedAnalyser {
  analyser: AnalyserNode
  /** True only when the underlying AudioContext is actively running. */
  isRunning: () => boolean
  /** Disconnects nodes and (if owned) closes the AudioContext. */
  close: () => void
}

function configure(analyser: AnalyserNode): AnalyserNode {
  analyser.fftSize = 1024
  analyser.smoothingTimeConstant = 0.6
  analyser.minDecibels = -90
  analyser.maxDecibels = -10
  return analyser
}

/**
 * Analyser tapped from a live microphone stream. The stream is NOT routed to
 * the speakers (no feedback) and nothing is recorded or stored here.
 */
export function createStreamAnalyser(stream: MediaStream): ManagedAnalyser | null {
  const Ctor = getAudioContextCtor()
  if (!Ctor) return null
  try {
    const ctx = new Ctor()
    void ctx.resume().catch(() => undefined)
    const source = ctx.createMediaStreamSource(stream)
    const analyser = configure(ctx.createAnalyser())
    source.connect(analyser)
    return {
      analyser,
      isRunning: () => ctx.state === 'running',
      close: () => {
        try {
          source.disconnect()
        } catch {
          // already disconnected
        }
        void ctx.close().catch(() => undefined)
      },
    }
  } catch {
    return null
  }
}

let sharedPlaybackContext: AudioContext | null = null

/** Create/resume inside a user gesture so playback analysis is allowed. */
export async function ensurePlaybackContext(): Promise<AudioContext | null> {
  const Ctor = getAudioContextCtor()
  if (!Ctor) return null
  try {
    if (!sharedPlaybackContext || sharedPlaybackContext.state === 'closed') {
      sharedPlaybackContext = new Ctor()
    }
    if (sharedPlaybackContext.state === 'suspended') {
      await Promise.race([
        sharedPlaybackContext.resume().catch(() => undefined),
        new Promise<void>((resolve) => setTimeout(resolve, 80)),
      ])
    }
    return sharedPlaybackContext
  } catch {
    return null
  }
}

/**
 * Routes an <audio> element through an analyser (still audible). Only attaches
 * to same-origin sources: cross-origin media would be muted by Web Audio.
 */
export function attachElementAnalyser(audio: HTMLAudioElement, url: string): ManagedAnalyser | null {
  const sameOrigin = url.startsWith('blob:') || url.startsWith('/')
  const ctx = sharedPlaybackContext
  if (!sameOrigin || !ctx || ctx.state !== 'running') return null
  try {
    const source = ctx.createMediaElementSource(audio)
    const analyser = configure(ctx.createAnalyser())
    source.connect(analyser)
    analyser.connect(ctx.destination)
    return {
      analyser,
      isRunning: () => ctx.state === 'running',
      close: () => {
        try {
          source.disconnect()
          analyser.disconnect()
        } catch {
          // already disconnected
        }
      },
    }
  } catch {
    return null
  }
}
