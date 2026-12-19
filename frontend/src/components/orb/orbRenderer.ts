import { BIN_COUNT } from '../../audio/spectrum'
import { FRAGMENT_SHADER, VERTEX_SHADER } from './orbShader'
import type { OrbParams } from './presets'

export interface OrbRenderer {
  resize: (pixels: number) => void
  render: (time: number, level: number, params: OrbParams, spectrum: Float32Array) => void
  dispose: () => void
}

const UNIFORMS = [
  'uRes',
  'uTime',
  'uLevel',
  'uSpec',
  'uSwirl',
  'uWarp',
  'uCore',
  'uRingAlpha',
  'uRingRadius',
  'uRingGain',
  'uSweep',
  'uPulse',
  'uGlow',
  'uTintMix',
  'uClosed',
  'uTint',
] as const

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn('[VoiceOrb] shader compile failed:', gl.getShaderInfoLog(shader))
    gl.deleteShader(shader)
    return null
  }
  return shader
}

/**
 * Creates the raw-WebGL orb renderer. Returns null when WebGL (or the shader)
 * is unavailable so the caller can use the Canvas 2D fallback.
 */
export function createOrbRenderer(
  canvas: HTMLCanvasElement,
  onContextLost: () => void,
): OrbRenderer | null {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'default',
  })
  if (!gl) return null

  const vs = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
  const program = gl.createProgram()
  if (!vs || !fs || !program) return null
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('[VoiceOrb] program link failed:', gl.getProgramInfoLog(program))
    return null
  }
  gl.useProgram(program)

  // Full-screen triangle
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const aPos = gl.getAttribLocation(program, 'aPos')
  gl.enableVertexAttribArray(aPos)
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

  // 32x1 spectrum texture (LUMINANCE, linear, clamped -> NPOT-safe in WebGL1)
  const texture = gl.createTexture()
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  const bytes = new Uint8Array(BIN_COUNT)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, BIN_COUNT, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes)

  const loc: Record<string, WebGLUniformLocation | null> = {}
  for (const name of UNIFORMS) loc[name] = gl.getUniformLocation(program, name)
  gl.uniform1i(loc.uSpec, 0)
  gl.clearColor(0, 0, 0, 0)

  const handleLost = (event: Event) => {
    event.preventDefault()
    onContextLost()
  }
  canvas.addEventListener('webglcontextlost', handleLost)

  return {
    resize(pixels) {
      if (canvas.width !== pixels || canvas.height !== pixels) {
        canvas.width = pixels
        canvas.height = pixels
      }
      gl.viewport(0, 0, pixels, pixels)
    },
    render(time, level, p, spectrum) {
      for (let i = 0; i < BIN_COUNT; i += 1) {
        bytes[i] = Math.round(Math.min(1, Math.max(0, spectrum[i])) * 255)
      }
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BIN_COUNT, 1, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes)

      gl.uniform2f(loc.uRes, canvas.width, canvas.height)
      gl.uniform1f(loc.uTime, time)
      gl.uniform1f(loc.uLevel, level)
      gl.uniform1f(loc.uSwirl, p.swirl)
      gl.uniform1f(loc.uWarp, p.warp)
      gl.uniform1f(loc.uCore, p.core)
      gl.uniform1f(loc.uRingAlpha, p.ringAlpha)
      gl.uniform1f(loc.uRingRadius, p.ringRadius)
      gl.uniform1f(loc.uRingGain, p.ringGain)
      gl.uniform1f(loc.uSweep, p.sweep)
      gl.uniform1f(loc.uPulse, p.pulse)
      gl.uniform1f(loc.uGlow, p.glow)
      gl.uniform1f(loc.uTintMix, p.tintMix)
      gl.uniform1f(loc.uClosed, p.closed)
      gl.uniform3f(loc.uTint, p.tintR, p.tintG, p.tintB)

      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', handleLost)
      gl.deleteTexture(texture)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      // Intentionally NOT calling WEBGL_lose_context.loseContext(): React
      // StrictMode re-runs the effect on the same canvas and would receive a
      // permanently dead context. Freed resources + unmount GC are sufficient.
    },
  }
}
