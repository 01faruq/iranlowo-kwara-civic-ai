import {
  BIN_COUNT,
  createSpectrumScratch,
  fillSpectrum,
  synthSpeech,
} from '../../audio/spectrum'
import { cloneParams, easeParams, ORB_PRESETS } from './presets'
import type { OrbParams, OrbState } from './presets'

export interface OrbDriver {
  params: OrbParams
  spectrum: Float32Array
  level: number
  /** Advance one frame: ease uniforms toward the state preset, refresh spectrum. */
  update: (dt: number, time: number, state: OrbState, analyser: AnalyserNode | null) => void
  /** Jump straight to a state's preset with a flat spectrum (static render). */
  snap: (state: OrbState) => void
}

/**
 * Turns (state + optional AnalyserNode) into per-frame shader inputs.
 *  - listening: real mic FFT bins (+ faint breathing floor so it never looks dead)
 *  - speaking : real playback FFT when available, otherwise a multi-harmonic
 *               speech envelope (browser speechSynthesis exposes no audio data)
 *  - others   : flat spectrum; the shader animates the ring itself
 */
export function createOrbDriver(initial: OrbState): OrbDriver {
  const raw = new Float32Array(BIN_COUNT)
  let scratch: Uint8Array<ArrayBuffer> | null = null
  let scratchFor: AnalyserNode | null = null

  const driver: OrbDriver = {
    params: cloneParams(ORB_PRESETS[initial]),
    spectrum: new Float32Array(BIN_COUNT),
    level: 0,

    update(dt, time, state, analyser) {
      easeParams(driver.params, ORB_PRESETS[state], 1 - Math.exp(-dt * 6))
      raw.fill(0)

      const live = analyser !== null && analyser.context.state === 'running'
      if (live && analyser && (state === 'listening' || state === 'speaking')) {
        if (scratchFor !== analyser || !scratch) {
          scratch = createSpectrumScratch(analyser)
          scratchFor = analyser
        }
        fillSpectrum(analyser, scratch, raw)
      } else if (state === 'speaking') {
        synthSpeech(time, raw)
      }

      if (state === 'listening') {
        for (let i = 0; i < BIN_COUNT; i += 1) {
          const floor = 0.07 + 0.05 * Math.sin(i * 0.55 + time * 3.1)
          if (raw[i] < floor) raw[i] = floor
        }
      }

      const attack = 1 - Math.exp(-dt * 28)
      const release = 1 - Math.exp(-dt * 7)
      let sum = 0
      for (let i = 0; i < BIN_COUNT; i += 1) {
        const current = driver.spectrum[i]
        const next = current + (raw[i] - current) * (raw[i] > current ? attack : release)
        driver.spectrum[i] = next
        sum += next
      }
      const target = Math.min(1, (sum / BIN_COUNT) * 2.2)
      driver.level += (target - driver.level) * (1 - Math.exp(-dt * 10))
    },

    snap(state) {
      Object.assign(driver.params, ORB_PRESETS[state])
      driver.spectrum.fill(0)
      driver.level = 0
    },
  }
  return driver
}
