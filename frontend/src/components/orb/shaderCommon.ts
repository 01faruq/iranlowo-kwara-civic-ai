/**
 * Raw WebGL1 shaders for <VoiceOrb /> (zero dependencies, no Three.js).
 * Split in three chunks: common (uniforms + noise), glass sphere, main (ring + compose).
 */
export const VERTEX_SHADER = `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`

export const FRAG_COMMON = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 uRes;
uniform float uTime;
uniform float uLevel;
uniform sampler2D uSpec;

uniform float uSwirl;
uniform float uWarp;
uniform float uCore;
uniform float uRingAlpha;
uniform float uRingRadius;
uniform float uRingGain;
uniform float uSweep;
uniform float uPulse;
uniform float uGlow;
uniform float uTintMix;
uniform float uClosed;
uniform vec3 uTint;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;
const float COLS = 96.0;
const float DOT_STEP = 0.042;

const vec3 INDIGO_DEEP = vec3(0.015, 0.02, 0.07);
const vec3 INDIGO = vec3(0.30, 0.34, 1.0);
const vec3 EMERALD = vec3(0.02, 0.72, 0.47);
const vec3 GOLD = vec3(0.96, 0.70, 0.26);

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = m * p;
    a *= 0.5;
  }
  return v;
}
`
