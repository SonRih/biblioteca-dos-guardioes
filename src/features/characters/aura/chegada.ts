import { SCREEN, SHADOW } from './glsl';
import { HEAD, STRIP } from './fitas';
import { floor } from './discos';
import type { Colors, Layer } from './motor';
import { object } from './objetos';

/**
 * As entradas (ADR-124): o tempo destas camadas conta do começo da entrada. A rara se forma numa coluna de luz; a épica cai do alto e
 * racha o chão; a lendária junta força no escuro e explode.
 */
export type Grade = 'rara' | 'epica' | 'lendaria';
/** O instante do impacto, em segundos. */
export const IMPACT: Record<Grade, number> = { rara: 0.25, epica: 0.62, lendaria: 2.5 };

const light = (fragment: string, colors: Colors, p: readonly number[], only?: 1 | -1): Layer => ({
  vertex: SCREEN,
  fragment: `in vec2 at; out vec4 color;\nvoid main() {\n${fragment}\n  color = vec4(min(c, vec3(1.0)), clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0));\n}`,
  colors,
  p,
  ...(only && { only }),
});

/** Coluna de luz. P: quando abre, quando fecha, largura e força. */
const beam = (colors: Colors, p: readonly number[]) =>
  light(
    `
  float on = smoothstep(P.x, P.x + 0.16, time) * smoothstep(P.y, P.y - 0.55, time);
  float wide = P.z * (0.25 + 0.75 * smoothstep(P.x, P.x + 0.3, time)) * (1.0 - 0.8 * smoothstep(P.y - 0.7, P.y, time));
  float d = abs(at.x) / max(wide, 0.01), core = exp(-d * d * 3.2), edge = smoothstep(1.3, 1.0, d) * smoothstep(0.72, 1.0, d);
  float streak = texture(noises, vec2(at.x * 1.3, at.y * 0.10 - time * 1.5)).r, thin = texture(noises, vec2(at.x * 3.4 + 0.4, at.y * 0.14 - time * 2.2)).g;
  vec3 c = mix(mid, hot, core * core * 0.55) * core * (0.3 + 1.9 * streak * thin) + mix(mid, hot, 0.5) * edge * 0.5;
  c *= on * P.w * smoothstep(-0.32, 0.02, at.y) * smoothstep(4.4, 2.4, at.y) * (side > 0.0 ? 0.4 : 1.0);`,
    colors,
    p,
  );
/** Clarão no meio. P: o instante, quanto dura, tamanho e força. */
const flash = (colors: Colors, p: readonly number[]) =>
  light(
    `
  float t = time - P.x, on = t < 0.0 ? 0.0 : exp(-t / P.y * 4.0);
  float r = length((at - vec2(0.0, 1.35)) * vec2(1.0, 0.85)) / P.z;
  vec3 c = (mix(mid, hot, exp(-r * 2.4)) * exp(-r * 1.9) + hot * exp(-r * 3.2) * 0.5) * on * P.w * (side > 0.0 ? 0.42 : 1.0);`,
    colors,
    p,
  );
/** O contorno aceso do vulto, no escuro, com a luz que passa por ele. P: até quando, e a força. */
const outline = (colors: Colors, p: readonly number[]): Layer => ({
  vertex: SCREEN,
  fragment: `
in vec2 at; out vec4 color;
${SHADOW}
void main() {
  float here = body(at, 0.0), on = smoothstep(0.1, 0.9, time) * smoothstep(P.x + 0.02, P.x - 0.1, time);
  if (here < 0.02 || on <= 0.0) discard;
  float edge = smoothstep(0.30, 0.9, 1.0 - body(at, 2.2)), thin = smoothstep(0.35, 0.95, 1.0 - body(at, 1.0));
  float sweep = exp(-pow((at.y * 0.8 + at.x * 0.6 - 4.2 + mod(time, 1.25) * 4.6) * 1.6, 2.0));
  float wave = 0.6 + 0.4 * texture(noises, vec2(at.x * 0.3, at.y * 0.3 - time * 0.4)).r * 2.0;
  vec3 c = (mid * edge * 0.9 * wave + mix(hot, vec3(1.0), 0.3) * thin * (0.5 + sweep)) * on * P.y * here;
  color = vec4(min(c, vec3(1.0)), clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0));
}`,
  colors,
  only: 1,
  p,
});
/** Riscos que partem do meio, como em quadrinho. P: o instante, quanto dura e força. */
const lines = (colors: Colors, p: readonly number[]) =>
  light(
    `
  float t = time - P.x, k = clamp(t / P.y, 0.0, 1.0), on = step(0.0, t) * (1.0 - k) * (1.0 - k);
  vec2 q = at - vec2(0.0, 1.5); float r = length(q), a = atan(q.y, q.x) / TAU;
  float ray = texture(noises, vec2(a * 5.0, 0.31)).a * 0.0 + texture(noises, vec2(a * 9.0, 0.37)).r;
  float line = smoothstep(0.60, 0.74, ray) * smoothstep(0.55 + k * 1.5, 1.05 + k * 1.7, r);
  vec3 c = mix(mid, hot, ray) * line * on * P.z;`,
    colors,
    p,
    -1,
  );
/** Onda de choque no chão. P: raio, altura, o instante e quanto dura. */
const shock = (colors: Colors, p: readonly number[]) =>
  floor(
    `
  float t = clamp((time - P.z) / P.w, 0.0, 1.0), open_ = 1.0 - pow(1.0 - t, 3.0);
  float n = texture(noises, vec2(atan(q.y, q.x) / TAU * 3.0, 0.2)).r;
  float far = open_ * 0.94, wide = mix(0.20, 0.03, open_);
  float light_ = smoothstep(wide, 0.0, abs(r - far + (n - 0.5) * 0.05)) * (1.0 - t) * step(P.z, time);
  light_ += exp(-r * 5.0) * (1.0 - t) * (1.0 - t) * step(P.z, time) * 0.8;
  vec3 c = mix(mid, hot, light_) * light_ * 1.3;
  color = vec4(min(c, vec3(1.0)), clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0));`,
    p,
  )(colors, { p });
/** Anel que sobe do chão à cabeça, formando o corpo. P: raio, começo e fim. */
const halo = (colors: Colors, p: readonly number[]): Layer => ({
  vertex: `
out vec2 q; out vec3 w; out float on;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  float k = clamp((time - P.y) / (P.z - P.y), 0.0, 1.0);
  on = smoothstep(0.0, 0.08, k) * smoothstep(1.0, 0.9, k);
  vec3 p = vec3(c.x * P.x, 3.35 * k, c.y * P.x); q = c; w = p;
  gl_Position = project(p);
}`,
  fragment: `
in vec2 q; in vec3 w; in float on; out vec4 color;
void main() {
  if (w.z * side < 0.0) discard;
  float r = length(q), line = smoothstep(0.05, 0.0, abs(r - 0.8)), soft = exp(-abs(r - 0.8) * 9.0) * smoothstep(1.0, 0.9, r);
  vec3 c = (mix(hot, vec3(1.0), 0.5) * line + mid * soft * 0.8) * on;
  color = vec4(min(c, vec3(1.0)), clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0));
}`,
  geometry: 'quadro',
  count: 1,
  colors,
  p,
});
/** O rastro de quem cai. P: começo, impacto e de que altura. */
const falling = (colors: Colors, p: readonly number[]): Layer => ({
  vertex: STRIP(`
vec3 path(float u) {
  float line = float(gl_InstanceID), k = clamp((time - P.x) / (P.y - P.x), 0.0, 1.0);
  float body_ = P.z * (1.0 - k * k) + 1.7;
  glow = step(P.x, time) * smoothstep(P.y + 0.25, P.y - 0.02, time);
  return vec3((hash(line) - 0.5) * 0.9 * step(0.5, line), mix(body_ + 3.4, body_ - 0.6, u), (hash(line + 4.0) - 0.5) * 0.7);
}
float wide(float u) { return (gl_InstanceID == 0 ? 0.42 : 0.05) * pow(u, 1.2); }`),
  fragment: `${HEAD}
void main() {
  float v = abs(uv.y), line = exp(-v * v * 5.0) * (1.0 - v) * uv.x;
  vec3 c = mix(mid, hot, uv.x * line) * line * glow * (side > 0.0 ? 0.35 : 1.0);
  color = vec4(min(c, vec3(1.0)), clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0));
}`,
  geometry: 'fita',
  count: 7,
  steps: 20,
  colors,
  p,
  q: [0, 0, 0, 20],
});
/** Lascas que voam do chão no impacto. P: o instante, força, tamanho. */
const shards = (colors: Colors, count: number, p: readonly number[]) =>
  object(
    'cristal',
    `void pose(float id) {
  vec4 r = hash4(id * 2.3 + 1.0); float t = max(time - P.x, 0.0), a = r.x * TAU, push = P.y * (0.55 + 0.7 * r.y);
  center = vec3(cos(a) * (0.35 + push * t * 0.9), max(push * 1.35 * (0.6 + 0.6 * r.z) * t - 3.4 * t * t, -0.05), sin(a) * (0.35 + push * t * 0.9));
  frame = ry(r.w * 9.0 + t * 6.0 * (r.x - 0.5)) * rx(t * 9.0 * (r.y - 0.3) + r.z * 6.0);
  form = (pos - vec3(0.0, 0.45, 0.0)) * vec3(1.6, 0.8, 1.3);
  scale = vec3(P.z * (0.4 + 1.0 * r.w) * step(P.x, time) * smoothstep(1.5, 0.9, t) + 0.0001);
}`,
    `
  float key = max(dot(m, LIGHT), 0.0), rim = pow(1.0 - abs(m.z), 1.5);
  vec3 c = mix(dark * 0.45, dark, key) + mid * rim * 0.8 + hot * exp(-(time - P.x) * 3.0) * 0.7;
  color = vec4(min(c, vec3(1.0)), 1.0);`,
    { p, q: [], r: [], solid: true },
  )(colors, count, { p });
/** Poeira que corre rente ao chão. P: o instante, alcance e tamanho. */
const dust = (colors: Colors, count: number, p: readonly number[]): Layer => ({
  vertex: `
out vec2 uv; out float glow; out vec4 dice;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; float id = float(gl_InstanceID);
  dice = hash4(id * 1.7); float t = max(time - P.x, 0.0), lasts = 0.8 + 0.6 * dice.y, k = clamp(t / lasts, 0.0, 1.0), a = (id + dice.x) / ${count.toFixed(1)} * TAU;
  float far = 0.45 + P.y * (1.0 - exp(-t * 3.2)) * (0.6 + 0.5 * dice.z), size = P.z * (0.45 + 0.9 * k) * (0.7 + 0.6 * dice.w);
  vec3 p = vec3(cos(a) * far, size * 0.45 + 0.25 * k, sin(a) * far);
  glow = step(P.x, time) * (1.0 - k) * smoothstep(0.0, 0.06, t); uv = c;
  gl_Position = p.z * side < 0.0 || glow <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : project(p + vec3(c * size, 0.0));
}`,
  fragment: `
in vec2 uv; in float glow; in vec4 dice; out vec4 color;
void main() {
  float r = length(uv); if (r > 1.0) discard;
  float n = texture(noises, uv * 0.22 + dice.xy * 3.0).r, up = texture(noises, uv * 0.22 + dice.xy * 3.0 + vec2(-0.02, 0.05)).r;
  float dense = smoothstep(0.0, 0.5, (1.0 - r * r) * (0.4 + n) - 0.32);
  vec3 c = mix(vec3(0.36, 0.33, 0.32), mix(vec3(0.86), hot, 0.4), clamp(0.5 + (n - up) * 3.0 + uv.y * 0.3, 0.0, 1.0));
  color = vec4(c, 1.0) * dense * glow * 0.42;
}`,
  geometry: 'quadro',
  count,
  colors,
  p,
});
/** Pontos de luz que correm para o meio até o impacto. P: o instante do impacto, de que distância vêm e tamanho. */
const gather = (colors: Colors, count: number, p: readonly number[]): Layer => ({
  vertex: `
out vec2 uv; out float glow;
vec3 at_(float t, vec4 r) {
  float a = r.x * TAU + t * t * 3.4, far = P.y * pow(1.0 - t, 1.4) * (0.6 + 0.5 * r.y);
  return vec3(cos(a) * far, mix(0.1 + 3.4 * r.z, 1.5, t * t), sin(a) * far * 0.8);
}
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; float id = float(gl_InstanceID), lasts = 0.75 + 0.7 * hash(id + 3.0);
  float beat = time / lasts + hash(id) * 6.0, t = fract(beat); vec4 r = hash4(id * 1.9 + floor(beat) * 2.7);
  vec3 p = at_(t, r); vec4 a = project(p), b = project(at_(t + 0.03, r));
  vec2 way = b.xy / b.w - a.xy / a.w; float turn_ = atan(way.x, way.y), long_ = 1.0 + clamp(length(way) * 30.0, 0.0, 5.0);
  glow = smoothstep(0.0, 0.2, t) * smoothstep(P.x, P.x - 0.12, time) * smoothstep(0.0, 0.8, time) * step(floor(beat) * lasts, P.x * 9.0);
  uv = c;
  gl_Position = p.z * side < 0.0 || glow <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : project(p + vec3(spin(-turn_) * (c * vec2(1.0, long_)) * P.z * (0.5 + r.w), 0.0));
}`,
  fragment: `
in vec2 uv; in float glow; out vec4 color;
void main() {
  float d = length(uv); vec3 c = (mix(mid, hot, 1.0 - d) * pow(max(0.0, 1.0 - d), 2.0) + vec3(1.0) * smoothstep(0.35, 0.0, d) * 0.8) * glow;
  color = vec4(min(c, vec3(1.0)), clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0));
}`,
  geometry: 'quadro',
  count,
  colors,
  p,
});

/** O que se desenha na chegada, por cima do efeito de sempre. */
export function arrivalLayers(grade: Grade, colors: Colors): Layer[] {
  const hit = IMPACT[grade];
  if (grade === 'rara')
    return [
      beam(colors, [0, 1.35, 0.62, 0.8]),
      halo(colors, [1.0, 0.18, 1.0]),
      shock(colors, [1.3, 0, 0.95, 0.6]),
    ];
  if (grade === 'epica')
    return [
      falling(colors, [0.2, hit, 3.4]),
      lines(colors, [hit, 0.45, 1.1]),
      shock(colors, [1.7, 0, hit, 0.6]),
      shock(colors, [1.25, 0, hit + 0.12, 0.7]),
      flash(colors, [hit, 0.5, 1.0, 1.0]),
      shards(colors, 16, [hit, 3.2, 0.2]),
      dust(colors, 26, [hit, 1.3, 0.5]),
    ];
  return [
    outline(colors, [hit, 1.1]),
    gather(colors, 90, [hit, 2.6, 0.032]),
    beam(colors, [hit, hit + 1.5, 1.15, 1.25]),
    lines(colors, [hit, 0.8, 1.5]),
    shock(colors, [2.0, 0, hit, 0.7]),
    shock(colors, [1.6, 0, hit + 0.14, 0.8]),
    shock(colors, [1.2, 0, hit + 0.3, 0.9]),
    flash(colors, [hit, 1.1, 1.8, 1.35]),
    shards(colors, 30, [hit, 4.2, 0.24]),
    dust(colors, 40, [hit, 1.6, 0.62]),
  ];
}
