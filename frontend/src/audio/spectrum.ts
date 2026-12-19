/**
 * Audio spectrum helpers shared by the microphone (listening) and the voice
 * player (speaking). Everything stays in RAM — no audio is persisted.
 */
export const BIN_COUNT = 32

export function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null
  const legacy = window as unknown as { webkitAudioContext?: typeof AudioContext }
  return window.AudioContext ?? legacy.webkitAudioContext ?? null
}

export function createSpectrumScratch(analyser: AnalyserNode): Uint8Array<ArrayBuffer> {
  return new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount))
}

/**
 * Reads FFT data and folds it into BIN_COUNT log-spaced bands (~90 Hz – 7 kHz,
 * the range that carries speech) normalised to 0..1.
 */
export function fillSpectrum(
  analyser: AnalyserNode,
  scratch: Uint8Array<ArrayBuffer>,
  out: Float32Array,
): boolean {
  analyser.getByteFrequencyData(scratch)
  const nyquist = analyser.context.sampleRate / 2
  const hzPerBin = nyquist / analyser.frequencyBinCount
  const lo = 90
  const hi = Math.min(7000, nyquist * 0.95)
  const ratio = hi / lo

  for (let i = 0; i < BIN_COUNT; i += 1) {
    const f0 = lo * ratio ** (i / BIN_COUNT)
    const f1 = lo * ratio ** ((i + 1) / BIN_COUNT)
    const b0 = Math.min(scratch.length - 1, Math.floor(f0 / hzPerBin))
    const b1 = Math.min(scratch.length, Math.max(b0 + 1, Math.ceil(f1 / hzPerBin)))
    let peak = 0
    for (let b = b0; b < b1; b += 1) {
      if (scratch[b] > peak) peak = scratch[b]
    }
    out[i] = Math.min(1, Math.max(0, (peak / 255 - 0.12) / 0.7))
  }
  return true
}

/**
 * Multi-harmonic speech envelope used when the real signal is unavailable
 * (browser speechSynthesis exposes no audio data). Syllable-rate amplitude
 * modulation × phrase pauses × three drifting formant bands × harmonic comb.
 */
export function synthSpeech(t: number, out: Float32Array, gain = 1): void {
  const tau = Math.PI * 2
  const syllable = 0.5 + 0.5 * Math.sin(t * tau * 3.7 + 0.6 * Math.sin(t * 1.3))
  const phrase = 0.55 + 0.45 * Math.sin(t * tau * 0.45)
  const gate = Math.min(1, Math.max(0, Math.sin(t * tau * 0.23 + 1.2) + 0.45))
  const env = Math.min(1, syllable ** 1.4 * phrase * gate)

  const f1 = 0.18 + 0.1 * Math.sin(t * 2.1)
  const f2 = 0.5 + 0.14 * Math.sin(t * 1.7 + 1)
  const f3 = 0.78 + 0.08 * Math.sin(t * 2.9 + 2)

  for (let i = 0; i < BIN_COUNT; i += 1) {
    const x = i / (BIN_COUNT - 1)
    const band =
      Math.exp(-((x - f1) ** 2) / 0.012) +
      0.8 * Math.exp(-((x - f2) ** 2) / 0.02) +
      0.55 * Math.exp(-((x - f3) ** 2) / 0.02)
    const harmonic = 0.75 + 0.25 * Math.sin(i * 1.9 + t * 9)
    out[i] = Math.min(1, env * band * harmonic * gain)
  }
}
