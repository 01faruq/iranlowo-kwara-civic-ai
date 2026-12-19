import { BIN_COUNT } from '../../audio/spectrum'
import type { OrbRenderer } from './orbRenderer'
import type { OrbParams } from './presets'

const COLS = 72

function rgb(r: number, g: number, b: number, a = 1): string {
  return `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${a})`
}

/**
 * Canvas 2D fallback used when WebGL is unavailable or reduced-motion is on.
 * Same visual language (obsidian glass sphere, Fresnel rim, specular, dot ring)
 * but no fluid plasma. Cheap enough for very old Android WebViews.
 */
export function createOrbFallback2d(canvas: HTMLCanvasElement): OrbRenderer | null {
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  let size = canvas.width || 300

  return {
    resize(pixels) {
      size = pixels
      if (canvas.width !== pixels || canvas.height !== pixels) {
        canvas.width = pixels
        canvas.height = pixels
      }
    },
    render(time, level, p: OrbParams, spectrum: Float32Array) {
      const half = size / 2
      const unit = half // uv units: half-size == 1.0
      const coreR = p.core * unit * (1 + 0.06 * level)
      const ringR = p.ringRadius * unit
      const tint = rgb(p.tintR, p.tintG, p.tintB)

      ctx.clearRect(0, 0, size, size)
      ctx.save()
      ctx.translate(half, half)

      // Ambient halo
      const halo = ctx.createRadialGradient(0, 0, coreR * 0.9, 0, 0, unit)
      const haloColor = p.tintMix > 0.3 ? tint : 'rgb(76,86,255)'
      halo.addColorStop(0, haloColor.replace('rgb(', 'rgba(').replace(')', `,${0.28 * p.glow})`))
      halo.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = halo
      ctx.beginPath()
      ctx.arc(0, 0, unit, 0, Math.PI * 2)
      ctx.fill()

      // Glass sphere body
      const body = ctx.createRadialGradient(-coreR * 0.3, -coreR * 0.35, coreR * 0.05, 0, 0, coreR)
      body.addColorStop(0, p.tintMix > 0.3 ? tint : 'rgb(56,70,160)')
      body.addColorStop(0.55, 'rgb(14,22,66)')
      body.addColorStop(1, 'rgb(4,6,22)')
      ctx.fillStyle = body
      ctx.beginPath()
      ctx.arc(0, 0, coreR, 0, Math.PI * 2)
      ctx.fill()

      // Slow emerald/gold glow drifting inside (cheap stand-in for plasma)
      ctx.save()
      ctx.beginPath()
      ctx.arc(0, 0, coreR, 0, Math.PI * 2)
      ctx.clip()
      const driftX = Math.cos(time * 0.4 * p.swirl) * coreR * 0.35
      const driftY = Math.sin(time * 0.33 * p.swirl) * coreR * 0.35
      const plasma = ctx.createRadialGradient(driftX, driftY, 0, driftX, driftY, coreR * 0.8)
      plasma.addColorStop(0, 'rgba(10,184,120,0.55)')
      plasma.addColorStop(0.6, 'rgba(242,178,66,0.18)')
      plasma.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = plasma
      ctx.fillRect(-coreR, -coreR, coreR * 2, coreR * 2)
      ctx.restore()

      // Fresnel rim
      const rim = ctx.createRadialGradient(0, 0, coreR * 0.7, 0, 0, coreR)
      rim.addColorStop(0, 'rgba(110,150,255,0)')
      rim.addColorStop(1, p.tintMix > 0.3 ? tint : 'rgba(130,160,255,0.85)')
      ctx.fillStyle = rim
      ctx.beginPath()
      ctx.arc(0, 0, coreR, 0, Math.PI * 2)
      ctx.fill()

      // Optical liquid-glass edge: thin curved top-left Fresnel rim arc
      // plus a subtle warm Harmony Gold counter-glint bottom-right.
      ctx.save()
      ctx.beginPath()
      ctx.arc(0, 0, coreR, 0, Math.PI * 2)
      ctx.clip()

      const arcR = coreR * 0.93
      const tlGrad = ctx.createLinearGradient(
        Math.cos(Math.PI * 1.08) * arcR,
        Math.sin(Math.PI * 1.08) * arcR,
        Math.cos(Math.PI * 1.44) * arcR,
        Math.sin(Math.PI * 1.44) * arcR,
      )
      tlGrad.addColorStop(0, 'rgba(224,240,255,0)')
      tlGrad.addColorStop(0.5, 'rgba(224,240,255,0.82)')
      tlGrad.addColorStop(1, 'rgba(224,240,255,0)')
      ctx.strokeStyle = tlGrad
      ctx.lineWidth = Math.max(1.5, coreR * 0.032)
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(0, 0, arcR, Math.PI * 1.08, Math.PI * 1.44)
      ctx.stroke()

      const brGrad = ctx.createLinearGradient(
        Math.cos(Math.PI * 0.08) * arcR,
        Math.sin(Math.PI * 0.08) * arcR,
        Math.cos(Math.PI * 0.36) * arcR,
        Math.sin(Math.PI * 0.36) * arcR,
      )
      brGrad.addColorStop(0, 'rgba(223,159,40,0)')
      brGrad.addColorStop(0.5, 'rgba(223,159,40,0.45)')
      brGrad.addColorStop(1, 'rgba(223,159,40,0)')
      ctx.strokeStyle = brGrad
      ctx.lineWidth = Math.max(1, coreR * 0.02)
      ctx.beginPath()
      ctx.arc(0, 0, arcR, Math.PI * 0.08, Math.PI * 0.36)
      ctx.stroke()
      ctx.restore()

      // Dot-matrix ring (mirrored spectrum, low freq at the bottom)
      const step = 0.042 * unit
      const dotR = step * 0.34
      const maxRows = 7
      for (let c = 0; c < COLS; c += 1) {
        const phi = ((c + 0.5) / COLS) * Math.PI * 2 - Math.PI // 0 at top
        const s = 1 - Math.abs(phi) / Math.PI
        const bin = spectrum[Math.min(BIN_COUNT - 1, Math.floor(s * BIN_COUNT))] ?? 0
        const h = p.ringGain * bin * 0.28 * unit
        const rows = Math.min(maxRows, Math.floor(h / step) + 1)
        for (let row = 0; row < rows; row += 1) {
          const rr = ringR + row * step
          const x = Math.sin(phi) * rr
          const y = -Math.cos(phi) * rr
          const grad = row / maxRows
          const lowBoost = s < 0.5 ? 1 + (0.5 - s) * 0.45 : 1
          const alpha = Math.min(1, p.ringAlpha * (0.5 + 0.5 * (1 - grad)) * lowBoost)
          ctx.fillStyle =
            p.tintMix > 0.3
              ? rgb(p.tintR, p.tintG, p.tintB, alpha)
              : grad < 0.6
                ? `rgba(30,230,150,${alpha})`
                : `rgba(120,130,255,${alpha})`
          ctx.beginPath()
          ctx.arc(x, y, dotR, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // Verdict closed ring
      if (p.closed > 0.05) {
        ctx.strokeStyle = tint
        ctx.globalAlpha = Math.min(1, p.closed)
        ctx.lineWidth = Math.max(2, unit * 0.012)
        ctx.beginPath()
        ctx.arc(0, 0, ringR, 0, Math.PI * 2)
        ctx.stroke()
        ctx.globalAlpha = 1
      }

      ctx.restore()
    },
    dispose() {
      ctx.clearRect(0, 0, size, size)
    },
  }
}
