/**
 * VoiceOrb state machine. Each state is a full set of shader uniforms that the
 * component eases toward every frame (no hard cuts between states).
 *
 * All radii are in "uv units": the canvas half-size is 1.0.
 */
export type OrbState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'verdict_verified'
  | 'verdict_scam'

export const PARAM_KEYS = [
  'swirl', // plasma flow speed
  'warp', // domain-warp strength (fluid turbulence)
  'core', // sphere radius
  'ringAlpha', // dot-matrix ring brightness
  'ringRadius', // dot-matrix ring base radius
  'ringGain', // how far spectrum bars extend (0..1)
  'sweep', // "thinking" orbiting highlight on the ring
  'pulse', // outward acoustic pulse rings (speaking / verdict)
  'glow', // ambient halo strength
  'tintMix', // verdict colour takeover (0 = plasma palette)
  'closed', // 1 = complete, closed ring (verdict)
  'tintR',
  'tintG',
  'tintB',
] as const

export type ParamKey = (typeof PARAM_KEYS)[number]
export type OrbParams = Record<ParamKey, number>

const EMERALD = { tintR: 0.1, tintG: 0.85, tintB: 0.55 }
const CRIMSON = { tintR: 1.0, tintG: 0.22, tintB: 0.22 }

export const ORB_PRESETS: Record<OrbState, OrbParams> = {
  idle: {
    swirl: 0.4,
    warp: 1.1,
    core: 0.44,
    ringAlpha: 0.45,
    ringRadius: 0.64,
    ringGain: 0.22,
    sweep: 0,
    pulse: 0,
    glow: 0.45,
    tintMix: 0,
    closed: 0,
    ...EMERALD,
  },
  listening: {
    swirl: 1.0,
    warp: 1.4,
    core: 0.4,
    ringAlpha: 1,
    ringRadius: 0.62,
    ringGain: 1,
    sweep: 0,
    pulse: 0,
    glow: 0.8,
    tintMix: 0,
    closed: 0,
    ...EMERALD,
  },
  thinking: {
    swirl: 2.2,
    warp: 2.0,
    core: 0.44,
    ringAlpha: 0.9,
    ringRadius: 0.64,
    ringGain: 0.12,
    sweep: 1,
    pulse: 0,
    glow: 0.6,
    tintMix: 0,
    closed: 0,
    ...EMERALD,
  },
  speaking: {
    swirl: 1.1,
    warp: 1.5,
    core: 0.44,
    ringAlpha: 1,
    ringRadius: 0.64,
    ringGain: 0.95,
    sweep: 0,
    pulse: 1,
    glow: 0.9,
    tintMix: 0,
    closed: 0,
    ...EMERALD,
  },
  verdict_verified: {
    swirl: 0.6,
    warp: 1.0,
    core: 0.46,
    ringAlpha: 1,
    ringRadius: 0.66,
    ringGain: 0,
    sweep: 0,
    pulse: 0.5,
    glow: 1,
    tintMix: 0.8,
    closed: 1,
    ...EMERALD,
  },
  verdict_scam: {
    swirl: 1.6,
    warp: 1.8,
    core: 0.44,
    ringAlpha: 1,
    ringRadius: 0.64,
    ringGain: 0,
    sweep: 0,
    pulse: 0.6,
    glow: 1,
    tintMix: 0.85,
    closed: 1,
    ...CRIMSON,
  },
}

export function cloneParams(source: OrbParams): OrbParams {
  return { ...source }
}

/** Exponentially ease `current` toward `target` in place. k in 0..1. */
export function easeParams(current: OrbParams, target: OrbParams, k: number): void {
  for (const key of PARAM_KEYS) {
    current[key] += (target[key] - current[key]) * k
  }
}

export const ORB_STATE_LABEL: Record<OrbState, string> = {
  idle: 'Ready',
  listening: 'Listening',
  thinking: 'Checking',
  speaking: 'Speaking',
  verdict_verified: 'Verified',
  verdict_scam: 'Scam alert',
}
