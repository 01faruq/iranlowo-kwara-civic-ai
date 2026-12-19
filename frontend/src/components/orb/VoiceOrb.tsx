import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '../../design/usePrefersReducedMotion'
import { createOrbDriver } from './orbDriver'
import { createOrbFallback2d } from './orbFallback2d'
import { createOrbRenderer } from './orbRenderer'
import type { OrbRenderer } from './orbRenderer'
import { ORB_STATE_LABEL } from './presets'
import type { OrbState } from './presets'

interface VoiceOrbProps {
  state: OrbState
  /** Live FFT source: mic stream while listening, playback while speaking. */
  analyser?: AnalyserNode | null
  /** Rendered CSS size in px (the orb draws inside a square canvas). */
  size?: number
  className?: string
}

const MAX_DPR = 2

/**
 * Raw-WebGL voice orb (no Three.js). Falls back to a Canvas 2D render when
 * WebGL is unavailable, the context is lost, or `prefers-reduced-motion` is on
 * (in which case it draws a single static frame per state change).
 */
export function VoiceOrb({ state, analyser = null, size = 300, className }: VoiceOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const reduced = usePrefersReducedMotion()
  const [forceFallback, setForceFallback] = useState(false)

  const stateRef = useRef<OrbState>(state)
  const analyserRef = useRef<AnalyserNode | null>(analyser)
  useEffect(() => {
    stateRef.current = state
    analyserRef.current = analyser
  }, [state, analyser])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const useStatic = reduced || forceFallback
    let renderer: OrbRenderer | null = useStatic
      ? createOrbFallback2d(canvas)
      : createOrbRenderer(canvas, () => setForceFallback(true))
    if (!renderer && !useStatic) {
      // Shader failed to compile on this GPU: a canvas that already has a webgl
      // context can't hand out a 2d one, so remount via the fallback flag.
      queueMicrotask(() => setForceFallback(true))
      return
    }
    if (!renderer) return

    const driver = createOrbDriver(stateRef.current)
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
    const pixels = Math.round(size * dpr)
    renderer.resize(pixels)

    let raf = 0
    let visible = true
    let last = performance.now()
    const start = last

    const drawStatic = () => {
      driver.snap(stateRef.current)
      renderer?.render(0, 0, driver.params, driver.spectrum)
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (!visible || document.hidden) {
        last = now
        return
      }
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const time = (now - start) / 1000
      driver.update(dt, time, stateRef.current, analyserRef.current)
      renderer?.render(time, driver.level, driver.params, driver.spectrum)
    }

    let io: IntersectionObserver | null = null
    if (useStatic) {
      drawStatic()
    } else {
      raf = requestAnimationFrame(frame)
      io = new IntersectionObserver(([entry]) => {
        visible = entry?.isIntersecting ?? true
      })
      io.observe(canvas)
    }

    return () => {
      cancelAnimationFrame(raf)
      io?.disconnect()
      renderer?.dispose()
      renderer = null
    }
  }, [reduced, forceFallback, size])

  // Static (reduced-motion / fallback-static) mode: repaint when the state changes.
  useEffect(() => {
    if (!(reduced || forceFallback)) return
    const canvas = canvasRef.current
    if (!canvas) return
    const renderer = createOrbFallback2d(canvas)
    if (!renderer) return
    const driver = createOrbDriver(state)
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
    renderer.resize(Math.round(size * dpr))
    driver.snap(state)
    renderer.render(0, 0, driver.params, driver.spectrum)
  }, [state, reduced, forceFallback, size])

  return (
    <canvas
      key={reduced || forceFallback ? 'static-2d' : 'live-webgl'}
      ref={canvasRef}
      role="img"
      aria-label={`Voice assistant: ${ORB_STATE_LABEL[state]}`}
      className={className}
      style={{ width: size, height: size, display: 'block' }}
    />
  )
}
