/**
 * Liquid-glass sphere: obsidian/indigo core with domain-warped fluid plasma
 * (Emerald, Luminous Indigo, Harmony Gold), Fresnel rim `pow(1 - N.z, 3)`,
 * crisp top-left specular highlight and a soft glass window.
 */
export const FRAG_SPHERE = `
vec3 glassSphere(vec2 uv, float core, float t) {
  vec2 n2 = uv / core;
  float z = sqrt(max(0.0, 1.0 - dot(n2, n2)));
  vec3 N = normalize(vec3(n2, z));
  float depth = 1.0 - z;

  vec2 p = n2 * 1.35 + n2 * depth * 0.7;
  float ts = t * 0.12 * uSwirl;
  float ca = cos(ts);
  float sa = sin(ts);
  p = mat2(ca, -sa, sa, ca) * p;

  // Domain-warped fluid plasma: f(p + warp * w(p + warp * q(p)))
  vec2 q = vec2(fbm(p + vec2(0.0, ts * 1.7)), fbm(p + vec2(5.2, 1.3) - ts));
  vec2 w = vec2(
    fbm(p + uWarp * q + vec2(1.7, 9.2) + ts * 0.6),
    fbm(p + uWarp * q + vec2(8.3, 2.8) - ts * 0.5)
  );
  float f = fbm(p + uWarp * w);

  vec3 col = mix(INDIGO_DEEP, INDIGO * 0.75, smoothstep(0.25, 0.75, f));
  col = mix(col, EMERALD, smoothstep(0.35, 0.85, w.x) * 0.75 * (0.4 + 0.6 * depth));
  col = mix(col, GOLD, smoothstep(0.55, 0.95, w.y * f * 2.0) * 0.55);
  col += INDIGO * 0.25 * smoothstep(0.5, 0.9, q.y);

  // Verdict takeover (verified = emerald, scam = crimson)
  col = mix(col, uTint * (0.25 + 1.1 * f), uTintMix * 0.75);

  // Obsidian depth: darker centre, brighter toward the limb
  col *= 0.38 + 0.95 * smoothstep(0.0, 1.0, depth) + 0.25 * f;

  // Fresnel rim lighting
  float fres = pow(1.0 - N.z, 3.0);
  vec3 rimCol = mix(vec3(0.42, 0.58, 1.0), uTint, uTintMix);
  col += fres * rimCol * 1.35;
  col += fres * GOLD * 0.55 * smoothstep(0.1, -0.7, N.y) * (1.0 - uTintMix * 0.6);

  // Optical liquid-glass edge: a thin curved crescent hugging the top-left rim
  // (tapers to nothing on both ends), plus a faint counter-glint bottom-right.
  float lenN = max(length(n2), 0.0001);
  vec2 dirN = n2 / lenN;
  float edge = 1.0 - lenN; // 0 at the limb, 1 at the centre
  float alignTL = max(dot(dirN, vec2(-0.6428, 0.7660)), 0.0);
  float thick = 0.075 * pow(alignTL, 3.0);
  float crescent = smoothstep(0.0, 0.010, edge)
    * (1.0 - smoothstep(thick * 0.30, max(thick, 0.0001), edge))
    * smoothstep(0.30, 0.80, alignTL);
  col += vec3(0.88, 0.94, 1.0) * crescent * 1.25;
  // inner hairline echo of the crescent (glass thickness)
  float echo = (1.0 - smoothstep(0.0, 0.006, abs(edge - 0.115 * alignTL - 0.03)))
    * smoothstep(0.55, 0.95, alignTL);
  col += vec3(0.6, 0.75, 1.0) * echo * 0.28;
  float alignBR = max(dot(dirN, vec2(0.6428, -0.7660)), 0.0);
  float glint = smoothstep(0.0, 0.010, edge)
    * (1.0 - smoothstep(0.0, 0.03 * pow(alignBR, 3.0) + 0.0001, edge))
    * smoothstep(0.45, 0.9, alignBR);
  col += mix(GOLD, uTint, uTintMix) * glint * 0.55;

  // Caustic pooled at the bottom of the glass
  col += EMERALD * 0.25 * pow(max(0.0, -N.y), 3.0) * z * (1.0 - uTintMix);

  return 1.0 - exp(-col * 1.4); // soft tonemap keeps highlights under 1.0
}
`
