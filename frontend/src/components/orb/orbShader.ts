import { FRAG_COMMON, VERTEX_SHADER } from './shaderCommon'
import { FRAG_SPHERE } from './shaderSphere'

export { VERTEX_SHADER }

/**
 * Main pass: ambient halo, sphere, radial acoustic dot-matrix equalizer ring
 * (additive light), acoustic pulse rings and the verdict closed ring.
 * Output is premultiplied alpha so the canvas composites over any background.
 */
const FRAG_MAIN = `
void main() {
  float minRes = min(uRes.x, uRes.y);
  // ZOOM < 1 magnifies the orb inside its square canvas (keeps room for the halo).
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / (0.5 * minRes) * 0.88;
  float aa = 2.0 / minRes;
  float r = length(uv);
  float t = uTime;

  float core = uCore * (1.0 + 0.06 * uLevel);
  float coreMask = 1.0 - smoothstep(core - aa, core + aa, r);

  vec3 light = vec3(0.0);
  vec3 coreCol = vec3(0.0);
  if (coreMask > 0.0) {
    coreCol = glassSphere(uv, core, t);
  }

  // Soft ambient glow: indigo above, emerald pooling below; fades to 0 well
  // before the canvas edge so no square/hard boundary can ever show.
  float outside = max(r - core, 0.0);
  float below = clamp(0.5 - uv.y * 0.55, 0.0, 1.0);
  vec3 glowCol = mix(mix(INDIGO, EMERALD, below), uTint, uTintMix);
  float fadeOut = 1.0 - smoothstep(0.78, 1.08, r);
  light += glowCol * uGlow * (0.24 + 0.28 * uLevel) * exp(-outside * 2.6) * fadeOut * (1.0 - coreMask);

  // Dot-matrix equalizer ring: low frequencies at the bottom, mirrored L/R
  float ringR = uRingRadius;
  float phi = atan(uv.x, uv.y);
  float colF = (phi + PI) / TAU * COLS;
  float colI = floor(colF);
  float phiC = (colI + 0.5) / COLS * TAU - PI;
  float s = 1.0 - abs(phiC) / PI;
  float bin = texture2D(uSpec, vec2(s * 0.97 + 0.015, 0.5)).r;

  float head = mod(t * 2.2, TAU) - PI;
  float behind = mod(head - phiC, TAU);
  float sweepBoost = uSweep * exp(-behind * 2.2);

  float idleBreath = 0.012 * (0.5 + 0.5 * sin(phiC * 3.0 + t * 1.3)) * (1.0 - uSweep);
  float h = uRingGain * bin * 0.22 + idleBreath + sweepBoost * 0.045;

  float rowF = (r - ringR) / DOT_STEP;
  float rowI = floor(rowF);
  float arcW = max(r, 0.2) * TAU / COLS;
  vec2 local = vec2((fract(colF) - 0.5) * arcW, (fract(rowF) - 0.5) * DOT_STEP);
  float dotR = 0.36 * DOT_STEP;
  float dotMask = 1.0 - smoothstep(dotR - aa, dotR + aa, length(local));

  float alive = 0.0;
  if (rowI >= 0.0) {
    alive = step((rowI + 0.5) * DOT_STEP, h + 0.5 * DOT_STEP);
  }
  if (rowI < 0.0 && rowI > -2.0) {
    alive = 0.35;
  }
  if (rowI == 0.0) {
    alive = max(alive, 0.6);
  }

  float grad = clamp((rowI + 0.5) * DOT_STEP / 0.22, 0.0, 1.0);
  vec3 dotCol = mix(vec3(0.10, 0.90, 0.60), vec3(0.45, 0.50, 1.0), smoothstep(0.0, 0.7, grad));
  dotCol = mix(dotCol, GOLD, smoothstep(0.7, 1.0, grad));
  dotCol = mix(dotCol, uTint, uTintMix * 0.85);

  // Additive bloom is strongest along the lower arc (s -> 0 at the bottom, since gl_FragCoord.y points up)
  float lowArc = smoothstep(0.75, 0.0, s);
  float bright = (0.75 + 0.5 * bin) * (1.0 + sweepBoost * 2.0) * (1.0 + 0.7 * lowArc);
  float ringFade = 1.0 - uClosed * 0.75;
  float inBand = step(-2.0, rowI) * (1.0 - step(8.0, rowI));
  light += dotCol * dotMask * alive * bright * uRingAlpha * ringFade * inBand * (1.0 - coreMask);
  light += dotCol * 0.16 * exp(-dot(local, local) / 0.0009) * alive * inBand * uRingAlpha * ringFade;

  // Broad bloom hugging the ring, weighted to the lower arc
  float bloomBand = exp(-abs(r - ringR - 0.02) * 16.0);
  light += mix(vec3(0.10, 0.90, 0.60), uTint, uTintMix * 0.85)
    * bloomBand * (0.06 + 0.28 * lowArc) * (0.5 + uLevel) * uRingAlpha * ringFade * (1.0 - coreMask);

  // Verdict closed ring + acoustic pulse rings
  float line = 1.0 - smoothstep(0.003, 0.003 + aa * 1.5, abs(r - ringR));
  light += uTint * line * uClosed * 1.4;
  light += uTint * exp(-abs(r - ringR) * 28.0) * 0.25 * uClosed;

  vec3 pulseCol = mix(vec3(0.20, 0.95, 0.65), uTint, uTintMix);
  for (int k = 0; k < 3; k++) {
    float ph = fract(t * 0.5 + float(k) / 3.0);
    float rr = ringR + 0.06 + ph * 0.2;
    float d = (r - rr) / 0.012;
    light += pulseCol * exp(-d * d) * (1.0 - ph) * (1.0 - ph) * uPulse * (0.35 + 0.9 * uLevel);
  }

  // Compose (premultiplied alpha)
  float a = clamp(coreMask + max(max(light.r, light.g), light.b), 0.0, 1.0);
  vec3 rgb = min(coreCol * coreMask + light, vec3(a));
  gl_FragColor = vec4(rgb, a);
}
`

export const FRAGMENT_SHADER = FRAG_COMMON + FRAG_SPHERE + FRAG_MAIN
