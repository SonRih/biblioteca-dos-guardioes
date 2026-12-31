import type { Tuning } from './campo';
import type { Colors, Layer } from './motor';

/**
 * O que voa solto, em profundidade. P: raio, altura, quanto dura e tamanho. Q: a volta que dá em torno do corpo, quanto oscila,
 * quanto estica no sentido do movimento e quanto pisca. R: quanto cada um vira no ar, quanto cresce até sumir e quanto sobe o que
 * está na frente.
 */
const LOOSE = (path: string) => `
out vec2 uv; out float glow, face, old; out vec4 dice;
vec3 place(float t, vec4 s, vec4 r) {
${path}
}
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  float id = float(gl_InstanceID) + seed * 61.0;
  vec4 s = hash4(id);
  float lasts = P.z * (0.65 + 0.7 * s.x), beat = time / lasts + s.y * 9.0;
  float t = fract(beat);
  vec4 r = hash4(id + floor(beat) * 1.37);
  dice = r;
  vec3 p = place(t, s, r), next = place(t + 0.012, s, r);
  p.xz = spin(-turn) * p.xz; next.xz = spin(-turn) * next.xz;
  float size = P.w * (0.45 + 0.9 * r.w) * (1.0 + p.z * 0.18) * mix(1.0, R.y, t * step(0.001, R.y));
  old = t;
  vec4 a = project(p), b = project(next);
  vec2 way = b.xy / b.w - a.xy / a.w;
  float long_ = 1.0 + Q.z * clamp(length(way) * 40.0, 0.0, 3.0);
  float turn_ = Q.z > 0.0 ? atan(way.x, way.y) : (r.z - 0.5) * time * 1.6 + r.y * TAU;
  // Vira no ar: a largura abre e fecha, e o verso é mais escuro.
  face = R.x > 0.0 ? cos(time * (1.5 + 3.0 * s.z) * R.x + s.w * TAU) : 1.0;
  vec2 o = spin(-turn_) * (c * vec2(R.x > 0.0 ? sign(face) * max(abs(face), 0.12) : 1.0, long_)) * size;
  glow = smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.7, t) * (1.0 - Q.w * (0.5 + 0.5 * sin(time * (6.0 + r.x * 12.0) + r.y * TAU)));
  if (p.z * side < 0.0) glow = 0.0;
  uv = c;
  gl_Position = project(p + vec3(o, 0.0));
  if (glow <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const PATHS = {
  /** Sobe do chão, abrindo e balançando. */
  sobe: LOOSE(`
  float a = r.x * TAU + t * Q.x, far = P.x * sqrt(0.12 + 0.88 * r.y) * (1.0 - 0.25 * t);
  vec3 p = vec3(cos(a) * far, t * P.y * (0.5 + 0.7 * r.z), sin(a) * far);
  p.x += sin(t * 9.0 + r.w * TAU) * Q.y * t;
  return p;`),
  /** Fumaça: nasce perto do chão, abre e sobe; a da frente fica baixa, para não esconder a pessoa. */
  fumega: LOOSE(`
  float a = r.x * TAU, far = P.x * sqrt(0.08 + 0.92 * r.y), near_ = (spin(-turn) * vec2(cos(a), sin(a))).y;
  float high = P.y * (0.35 + 0.8 * r.z) * mix(1.0, R.z, smoothstep(-0.1, 0.25, near_));
  vec3 p = vec3(cos(a) * far, P.w * 0.34 + high * t * (1.15 - 0.15 * t), sin(a) * far);
  p.x += sin(t * 3.5 + r.w * TAU) * Q.y * (0.3 + t); p.xz *= 1.0 - 0.28 * t * step(1.0, high);
  return p;`),
  /** Nuvem parada no alto, que gira devagar. */
  nuvem: LOOSE(`
  float a = r.x * TAU + time * 0.05, far = P.x * sqrt(0.1 + 0.9 * r.y);
  return vec3(cos(a) * far, P.y + (r.z - 0.5) * Q.y + 0.05 * sin(t * TAU), sin(a) * far * 0.8);`),
  /** Cai devagar, de cima até o chão. */
  cai: LOOSE(`
  float a = r.x * TAU + t * Q.x, far = P.x * sqrt(r.y);
  vec3 p = vec3(cos(a) * far * 1.25, P.y * (1.0 - t), sin(a) * far * 0.8);
  p.xz += vec2(sin(t * 7.0 + r.w * TAU), cos(t * 5.0 + r.z * TAU)) * Q.y;
  return p;`),
  /** Dá voltas em torno do corpo, subindo. */
  gira: LOOSE(`
  float a = r.x * TAU + t * Q.x * (0.7 + 0.6 * r.z), far = P.x * (0.72 + 0.4 * r.y);
  return vec3(cos(a) * far, P.y * (0.05 + 0.75 * r.w) + t * 0.5 + sin(t * 6.0 + r.w * TAU) * Q.y, sin(a) * far);`),
  /** Passeia sem rumo em volta. */
  vaga: LOOSE(`
  float a = r.x * TAU + sin(t * 5.0 + r.y * TAU) * 0.6 + t * Q.x, far = P.x * (0.55 + 0.5 * r.y + 0.12 * sin(t * 8.0 + r.z * TAU));
  return vec3(cos(a) * far, P.y * (0.06 + 0.86 * r.z) + sin(t * 6.3 + r.w * TAU) * Q.y, sin(a) * far);`),
};
/** Um rolo de fumaça: a mancha é comida pelo ruído, e a luz vem de cima. */
const PUFF = (solid: number) => `
  float r = length(uv); if (r > 1.0) discard;
  float a = dice.x * TAU + time * (dice.y - 0.5) * 0.35; mat2 m = spin(a);
  vec2 q = (m * uv) * 0.2 + dice.zw * 3.1, to = m * vec2(-0.3, 0.8) * 0.055;
  float n = texture(noises, q + vec2(0.0, time * 0.012)).r, up = texture(noises, q + to + vec2(0.0, time * 0.012)).r;
  float fine = texture(noises, q * 2.3).b;
  float d = (1.0 - r * r) * (0.3 + 1.15 * n) + (fine - 0.55) * 0.42 - 0.30 - old * 0.22;
  float dense = smoothstep(0.0, 0.62, d);
  float light = clamp(0.40 + (n - up) * 3.2 + uv.y * 0.26, 0.0, 1.0);
  vec3 c = ${solid > 0 ? 'mix(dark * 0.10, dark * 0.95, light); c = mix(c, mid, smoothstep(0.55, 1.0, light) * 0.42)' : 'mix(mid, hot, 0.25 + 0.75 * light)'};
  ${solid > 0 ? 'c += mid * smoothstep(0.0, 0.25, dense) * smoothstep(0.7, 0.25, dense) * 0.20;' : ''}
  float near_ = side > 0.0 ? ${solid > 0 ? '0.5' : '0.7'} : 1.0;
  color = vec4(c, 1.0) * dense * glow * near_ * ${solid > 0 ? '0.8' : '0.16'};`;
const DOTS = {
  fumaca: PUFF(1),
  bruma: PUFF(0),
  /** Um ponto quente com brilho em volta. */
  brasa: `
  float d = length(uv), core = smoothstep(0.42, 0.12, d), halo = pow(max(0.0, 1.0 - d), 2.4);
  vec3 c = (mix(mid, hot, dice.x) * halo * 0.8 + mix(hot, vec3(1.0), 0.6) * core) * glow;
  color = vec4(c, max(c.r, max(c.g, c.b)));`,
  /** Risco de luz, fino e comprido. */
  risco: `
  float line = smoothstep(0.5, 0.0, abs(uv.x)) * smoothstep(1.0, 0.2, abs(uv.y));
  vec3 c = mix(mid, hot, line) * line * glow;
  color = vec4(c, max(c.r, max(c.g, c.b)));`,
  /** Brilho de quatro pontas. */
  brilho: `
  vec2 q = abs(uv); float star = max(0.0, 1.0 - (sqrt(q.x) + sqrt(q.y)));
  float halo = pow(max(0.0, 1.0 - length(uv)), 3.0) * 0.5;
  vec3 c = (mix(hot, vec3(1.0), 0.7) * smoothstep(0.0, 0.5, star) + mid * halo) * glow;
  color = vec4(c, max(c.r, max(c.g, c.b)));`,
  petala: `
  vec2 q = uv * vec2(1.25, 1.0); float r = length(q), a = atan(q.x, q.y);
  float edge = 0.92 - 0.42 * pow(abs(a) / 3.1416, 1.4) - 0.16 * smoothstep(0.16, 0.0, abs(a));
  float in_ = smoothstep(edge, edge - 0.09, r);
  vec3 c = mix(mid, hot, clamp(0.5 - uv.y * 0.7 + 0.1 * cos(a * 14.0), 0.0, 1.0));
  c = mix(c, dark, smoothstep(0.35, 0.0, length(uv + vec2(0.0, 0.75))) * 0.6) * (face > 0.0 ? 1.0 : 0.78);
  color = vec4(c, 1.0) * in_ * glow;`,
  folha: `
  float half_ = (1.0 - uv.y * uv.y) * (0.52 - 0.18 * uv.y), in_ = smoothstep(half_, half_ - 0.08, abs(uv.x));
  vec3 c = mix(mid, hot, step(0.62, dice.y)); c = mix(c, dark, step(0.8, dice.x) * 0.55);
  c *= 0.82 + 0.18 * step(0.0, uv.x) + 0.0 * dice.z;
  c = mix(c, dark, smoothstep(0.05, 0.0, abs(uv.x)) * 0.5 + smoothstep(0.03, 0.0, abs(fract(uv.y * 3.0 + abs(uv.x) * 1.8) - 0.5)) * 0.18);
  color = vec4(c * (face > 0.0 ? 1.0 : 0.72), 1.0) * in_ * glow;`,
  floco: `
  float r = length(uv), a = abs(mod(atan(uv.y, uv.x) + 0.5236, 1.0472) - 0.5236);
  vec2 q = vec2(cos(a), sin(a)) * r;
  float arm = smoothstep(0.07, 0.03, q.y) * step(q.x, 0.9);
  float twig = smoothstep(0.06, 0.02, abs(q.y - abs(q.x - 0.42) * 0.9)) * step(0.42, q.x) * step(q.x, 0.68);
  twig += smoothstep(0.06, 0.02, abs(q.y - abs(q.x - 0.66) * 0.9)) * step(0.66, q.x) * step(q.x, 0.86);
  float soft = pow(max(0.0, 1.0 - r), 2.0);
  float near = step(0.62, dice.w);
  float shape = mix(smoothstep(0.55, 0.1, r), clamp(arm + twig, 0.0, 1.0), near) * glow;
  vec3 c = mix(mid, vec3(1.0), 0.8) * shape + mid * soft * 0.35 * glow;
  color = vec4(c, max(c.r, max(c.g, c.b)));`,
  confete: `
  float in_ = step(abs(uv.x), 0.62) * step(abs(uv.y), 0.95);
  vec3 c = dice.x < 0.34 ? dark : dice.x < 0.67 ? mid : hot;
  color = vec4(c * (0.62 + 0.38 * abs(face)), 1.0) * in_ * glow;`,
  /** Bolha de verdade: quase toda vazia, com a borda e dois reflexos. */
  bolha: `
  float r = length(uv); if (r > 1.0) discard;
  float edge = pow(r, 5.0) * smoothstep(1.0, 0.93, r);
  float shine = smoothstep(0.2, 0.04, length((uv - vec2(-0.38, 0.46)) * vec2(0.8, 1.2))) + 0.5 * smoothstep(0.12, 0.02, length(uv - vec2(0.42, -0.5)));
  vec3 c = mix(mid, hot, 0.5 + 0.5 * uv.y) * edge * 0.9 + vec3(1.0) * shine * 0.9 + mid * 0.07;
  color = vec4(c, max(c.r, max(c.g, c.b))) * glow;`,
  /** Pena: a haste no meio e as barbas, com falhas. */
  pena: `
  float y = uv.y, bend = uv.x + 0.16 * y * y - 0.05, half_ = 0.30 * sqrt(max(0.0, 1.0 - pow(abs(y * 0.96 - 0.10), 2.2))) * smoothstep(-0.98, -0.5, y);
  float split = smoothstep(0.06, 0.0, abs(fract(y * 2.3 + abs(bend) * 1.6 + dice.x) - 0.5) - 0.02) * smoothstep(0.08, 0.22, abs(bend));
  float in_ = smoothstep(half_, half_ - 0.05, abs(bend)) * (1.0 - split * 0.8), quill = smoothstep(0.03, 0.012, abs(bend)) * step(-1.0, y) * step(y, 0.8);
  vec3 c = mix(mid, hot, clamp(0.45 + 0.5 * y + 0.12 * sin((y + abs(bend) * 1.6) * 40.0), 0.0, 1.0)) * (face > 0.0 ? 1.0 : 0.8);
  c = mix(c, mix(dark, mid, 0.5), quill * 0.6);
  color = vec4(c, 1.0) * max(in_, quill) * glow;`,
  /** Cinza que flutua. */
  cinza: `
  float in_ = smoothstep(0.9, 0.5, length(uv * vec2(1.0, 1.0 + dice.x)) + 0.25 * sin(atan(uv.y, uv.x) * 3.0 + dice.y * 6.0));
  vec3 c = mix(dark * 0.5, mid, step(0.86, dice.z));
  color = vec4(c, 0.9) * in_ * glow;`,
};
export type Path = keyof typeof PATHS;
export type Dot = keyof typeof DOTS;
export const loose = (
  path: Path,
  dot: Dot,
  colors: Colors,
  count: number,
  options: Tuning = {},
): Layer => ({
  vertex: PATHS[path],
  fragment: `in vec2 uv; in float glow, face, old; in vec4 dice; out vec4 color;\nvoid main() {${DOTS[dot]}\n}`,
  geometry: 'quadro',
  count,
  colors,
  p: [1, 3, 2, 0.03],
  q: [0.8, 0.12, 0, 0.3],
  ...options,
});

/** Fumaça escura e bruma clara, em rolos. */
export const smoke = (colors: Colors, count = 54, options: Tuning = {}): Layer =>
  loose('fumega', 'fumaca', colors, count, {
    p: [1.12, 3.3, 4.8, 0.7],
    q: [0, 0.22, 0, 0],
    r: [0, 1.7, 0.16],
    ...options,
  });
export const mist = (colors: Colors, count = 34, options: Tuning = {}): Layer =>
  loose('fumega', 'bruma', colors, count, {
    p: [1.4, 0.42, 4.8, 0.6],
    q: [0, 0.3, 0, 0],
    r: [0, 1.6, 0.6],
    ...options,
  });

/** Olhos que abrem, encaram e piscam dentro da névoa. P: raio, altura, quanto duram e tamanho. */
export const eyes = (colors: Colors, count: number): Layer => ({
  vertex: `
out vec2 uv; out float open_;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  float id = float(gl_InstanceID) + seed * 31.0, lasts = P.z * (0.8 + 0.5 * hash(id)), beat = time / lasts + hash(id + 3.0) * 5.0;
  vec4 r = hash4(id * 1.7 + floor(beat) * 2.31);
  float t = fract(beat), way = r.x > 0.5 ? 1.0 : -1.0;
  vec3 p = vec3(way * P.x * (0.62 + 0.55 * r.y), P.y * (0.3 + 0.62 * r.z), -0.7);
  p.x += sin(time * 0.6 + r.w * TAU) * 0.05;
  open_ = smoothstep(0.08, 0.2, t) * smoothstep(0.95, 0.82, t);
  open_ *= 1.0 - smoothstep(0.03, 0.0, abs(t - 0.45 - 0.2 * r.w));
  uv = c;
  gl_Position = project(p + vec3(c * vec2(1.0, 0.5) * P.w * (0.6 + 0.7 * r.w), 0.0));
}`,
  fragment: `
in vec2 uv; in float open_; out vec4 color;
void main() {
  vec2 q = vec2(abs(uv.x) - 0.42, uv.y);
  q = mat2(0.94, -0.34, 0.34, 0.94) * q;
  float high = 0.34 * open_ + 0.001;
  float lid = (1.0 - q.x * q.x / 0.085) * high;
  float in_ = smoothstep(0.0, 0.09, lid - abs(q.y)) * step(0.02, open_);
  float iris = smoothstep(0.035, 0.012, abs(q.x)) * smoothstep(0.3, 0.1, abs(q.y));
  float halo = exp(-length(q * vec2(1.0, 1.6)) * 5.5) * open_;
  vec3 c = mix(mix(mid, hot, 0.7), vec3(1.0), smoothstep(0.1, 0.0, abs(q.y)) * 0.5) * in_ * (1.0 - iris * 0.85) + mid * halo * 0.5;
  color = vec4(c, max(c.r, max(c.g, c.b)));
}`,
  geometry: 'quadro',
  count,
  colors,
  only: -1,
  p: [1.05, 3.3, 4.2, 0.42],
});
