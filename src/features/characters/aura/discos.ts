import type { Tuning } from './campo';
import type { Colors, Layer } from './motor';

/** Um disco deitado no chão ou em pé, atrás. `q` é o ponto nele, de -1 a 1. */
const LYING = `
out vec2 q; out vec3 w;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vec3 p = vec3(c.x * P.x, 0.012 + P.y, c.y * P.x);
  q = spin(turn) * c; w = p;
  gl_Position = project(p);
}`;
export const floor =
  (fragment: string, p: readonly number[]) =>
  (colors: Colors, options: Tuning = {}): Layer => ({
    vertex: LYING,
    fragment: `in vec2 q; in vec3 w; out vec4 color;\nvoid main() {\n  if (w.z * side < 0.0) discard;\n  float r = length(q); if (r > 1.0) discard;\n${fragment}\n}`,
    geometry: 'quadro',
    count: 1,
    colors,
    p,
    ...options,
  });

/** Uma poça de luz. P: raio, altura, força e quanto pulsa. */
export const pool = floor(
  `
  float beat = 1.0 - P.w * (0.5 + 0.5 * sin(time * 2.2));
  vec3 c = mix(mid, hot, smoothstep(0.6, 0.0, r)) * pow(1.0 - r, 1.6) * P.z * beat;
  color = vec4(c, max(c.r, max(c.g, c.b)));`,
  [1.3, 0, 0.9, 0.2],
);
/** Ondas de choque que abrem uma atrás da outra. P: raio, altura, quantas por segundo e grossura. */
export const waves = floor(
  `
  float light = 0.0;
  for (int i = 0; i < 3; i++) {
    float t = fract(time * P.z + float(i) / 3.0), far = 0.18 + 0.82 * t;
    float soft = textureLod(noises, vec2(atan(q.y, q.x) / TAU * 2.0, time * 0.1 + float(i)), 0.0).r;
    light += smoothstep(P.w * (1.0 + t), 0.0, abs(r - far + (soft - 0.5) * 0.05)) * (1.0 - t) * (1.0 - t) * smoothstep(0.0, 0.1, t);
  }
  vec3 c = mix(mid, hot, light) * light;
  color = vec4(c, max(c.r, max(c.g, c.b)));`,
  [1.5, 0, 0.55, 0.05],
);
/** Água rasa: anéis que abrem, espuma na borda e reflexo. P: raio, altura e velocidade. */
export const puddle = floor(
  `
  float a = atan(q.y, q.x), n = texture(noises, q * 0.42 + vec2(time * 0.04, 0.0)).r, m = texture(noises, q * 0.9 - vec2(time * 0.05, time * 0.06)).g;
  float far = r + (n - 0.5) * 0.22;
  float wave = sin(far * 26.0 - time * 4.2 * P.z), ring_ = smoothstep(0.55, 1.0, wave) * smoothstep(0.95, 0.25, far);
  float foam = smoothstep(0.11, 0.0, abs(far - 0.84)) * smoothstep(0.38, 0.62, m) + ring_ * smoothstep(0.42, 0.62, m) * 0.7;
  float in_ = smoothstep(0.98, 0.7, far);
  vec3 c = mix(dark, mid, 0.25 + 0.5 * n + 0.25 * wave); c = mix(c, hot, ring_ * 0.5);
  c = mix(c, vec3(0.94, 1.0, 1.0), clamp(foam, 0.0, 1.0) * 0.85);
  float alpha = in_ * (0.42 + 0.2 * ring_ + 0.45 * clamp(foam, 0.0, 1.0));
  color = vec4(c * alpha, alpha);`,
  [1.42, 0, 1],
);
/** Rachaduras acesas no chão. P: raio, altura, força e tamanho das placas. */
export const cracks = floor(
  `
  vec2 g = q * P.w; vec2 i = floor(g), f = fract(g); float a = 9.0, b = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y); vec2 h = hash2(dot(i + o, vec2(7.1, 31.7))); float d = length(o + 0.5 + (h - 0.5) * 0.85 - f);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  float line = b - a, beat = 0.75 + 0.25 * sin(time * 1.8 + r * 6.0);
  float fall = smoothstep(1.0, 0.35, r + (texture(noises, q * 0.6).r - 0.5) * 0.5);
  float core = smoothstep(0.05, 0.0, line), halo = smoothstep(0.32, 0.0, line);
  vec3 c = (mix(mid, hot, core) * core + mid * halo * halo * 0.45) * fall * beat * P.z;
  color = vec4(c, max(c.r, max(c.g, c.b)));`,
  [1.35, 0, 1.2, 4.5],
);
/** Círculo de magia, desenhado uma vez e girado em três partes. P: raio, altura, voltas e força. */
const RUNES = `
  float ring = r > 0.8 ? 1.0 : r > 0.52 ? -0.7 : 0.45;
  vec2 g = spin(time * P.z * ring + Q.x) * q;
  float line = texture(art, g * 0.5 + 0.5).a, soft = textureLod(art, g * 0.5 + 0.5, 4.0).a;
  float beat = 0.82 + 0.18 * sin(time * 2.0 - r * 5.0);
  vec3 c = (mix(hot, vec3(1.0), 0.35) * line + mid * soft * 0.9) * beat * P.w;
  color = vec4(min(c, vec3(1.0)), clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0));`;
export const circle = (colors: Colors, options: Tuning = {}): Layer => ({
  ...floor(RUNES, [1.3, 0, 0.35, 1])(colors, options),
  art: 'runas',
});

/** Em pé, atrás da pessoa. P: raio, altura do meio, voltas e força. Q: giro de saída, profundidade e quanto se inclina. */
const STANDING = `
out vec2 q; out vec3 w;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vec3 p = vec3(c * P.x, 0.0);
  p.yz = spin(Q.z) * p.yz;
  p += vec3(0.0, P.y, Q.y);
  p.xz = spin(-turn) * p.xz;
  q = c; w = p;
  gl_Position = project(p);
}`;
export const upright =
  (fragment: string, p: readonly number[], q: readonly number[]) =>
  (colors: Colors, options: Tuning = {}): Layer => ({
    vertex: STANDING,
    fragment: `in vec2 q; in vec3 w; out vec4 color;\nvoid main() {\n  if (w.z * side < 0.0) discard;\n  float r = length(q); if (r > 1.0) discard;\n${fragment}\n}`,
    geometry: 'quadro',
    count: 1,
    colors,
    p,
    q,
    ...options,
  });
export const seal = (colors: Colors, options: Tuning = {}): Layer => ({
  ...upright(RUNES, [1.35, 2.0, 0.25, 0.9], [0, -0.7, 0])(colors, options),
  art: 'runas',
});

/** O mostrador do relógio, atrás da cabeça. P: raio, altura e força. */
export const dial = (colors: Colors, options: Tuning = {}): Layer => ({
  ...upright(
    `
  vec4 ink = texture(art, q * 0.5 + 0.5);
  float soft = textureLod(art, q * 0.5 + 0.5, 4.0).a, in_ = smoothstep(1.0, 0.985, r);
  vec3 c = dark * 0.16 + mid * 0.10 * (1.0 - r);
  c = mix(c, mix(hot, vec3(1.0), 0.25), ink.a) + mid * soft * 0.35;
  float alpha = in_ * max(ink.a, 0.72);
  color = vec4(min(c, vec3(1.0)) * alpha, alpha);`,
    [1.16, 2.02, 1],
    [0, -0.92, 0],
  )(colors, options),
  art: 'relogio',
});

/** Sol encoberto: o disco preto e a coroa. P: raio, altura e força. */
export const eclipse = upright(
  `
  const float DISC = 0.44;
  float a = atan(q.y, q.x) / TAU, out_ = max(r - DISC, 0.0);
  float ray = texture(noises, vec2(a * 2.0, r * 0.12 - time * 0.035)).r, fine = texture(noises, vec2(a * 6.0, r * 0.2 - time * 0.06)).g;
  float corona = exp(-out_ * (10.5 - 6.5 * ray)) * (0.42 + 0.9 * ray * fine * 2.0);
  float rim = exp(-out_ * 46.0), in_ = smoothstep(DISC, DISC - 0.008, r);
  float flare = pow(max(0.0, 1.0 - length(q - vec2(0.31, 0.312)) * 2.6), 5.0);
  vec3 c = mid * corona * 0.95 + mix(hot, vec3(1.0), 0.5) * rim + mix(hot, vec3(1.0), 0.75) * flare * 1.4;
  c *= smoothstep(1.0, 0.72, r) * P.z;
  float edge = smoothstep(0.30, DISC, r);
  c = mix(c, dark * 0.10 + mid * edge * edge * 0.12, in_) + mix(hot, vec3(1.0), 0.7) * flare * in_ * 0.8;
  float alpha = max(clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0), in_ * 0.97);
  color = vec4(min(c, vec3(alpha)), alpha);`,
  [2.05, 2.1, 1.1],
  [0, -0.95, 0],
);
