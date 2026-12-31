import type { Tuning } from './campo';
import type { Colors, Layer } from './motor';

/** Uma tira de passos ao longo de um caminho, sempre de frente para quem olha. `path(u)` dá o ponto e `wide(u)`, a meia largura. */
export const STRIP = (body: string) => `
out vec2 uv; out vec3 w; out vec4 dice; out float glow;
float id; vec4 s;
${body}
void main() {
  id = float(gl_InstanceID) + seed * 41.0; s = hash4(id); dice = s; glow = 1.0;
  float u = float(gl_VertexID >> 1) / Q.w, way = float(gl_VertexID & 1) * 2.0 - 1.0;
  vec3 p = path(u), q = path(u + 0.004);
  p.xz = spin(-turn) * p.xz; q.xz = spin(-turn) * q.xz;
  vec4 a = project(p), b = project(q);
  vec2 run = b.xy / b.w - a.xy / a.w;
  vec2 cross_ = normalize(vec2(-run.y, run.x) + vec2(1e-6, 0.0));
  uv = vec2(u, way); w = p;
  gl_Position = project(p + vec3(cross_ * way * wide(u), 0.0));
}`;
export const HEAD = `in vec2 uv; in vec3 w; in vec4 dice; in float glow; out vec4 color;\n`;

/**
 * Vento: laços que correm em volta do corpo, cada um com três fios e um véu entre eles. P: raio, altura, voltas por segundo e
 * grossura. Q: quanto da volta cada laço cobre.
 */
export const wind = (colors: Colors, loops = 3, options: Tuning = {}): Layer => ({
  vertex: STRIP(`
vec3 path(float u) {
  float loop = floor(float(gl_InstanceID) / 4.0), part = mod(float(gl_InstanceID), 4.0), k = hash(loop * 3.3 + seed);
  float way = part > 2.5 ? 0.0 : part - 1.0;
  float a = (k + loop * 0.37) * TAU + (u - 1.0) * Q.x * TAU + time * P.z * TAU * (0.85 + 0.3 * hash(loop + 5.0));
  float high = (loop + 0.5) / ${loops.toFixed(1)};
  float far = P.x * (1.1 - 0.2 * high + 0.05 * sin(time * 0.9 + loop * 2.0) + way * 0.035);
  float wave = 0.13 * sin(a * 2.0 + loop * 1.7) + way * (0.03 + 0.085 * sin(u * 3.1416)) * (1.0 + 0.5 * sin(a * 3.0 + way));
  return vec3(cos(a) * far, P.y * high + wave + (u - 0.5) * 0.42, sin(a) * far);
}
float wide(float u) {
  float part = mod(float(gl_InstanceID), 4.0); glow = part > 2.5 ? 0.0 : 1.0;
  return part > 2.5 ? 0.17 * sin(u * 3.1416) : P.w * (0.35 + 0.65 * sin(u * 3.1416)) * (part == 1.0 ? 1.25 : 0.8);
}`),
  fragment: `${HEAD}
void main() {
  if (w.z * side < 0.0) discard;
  float tail = smoothstep(0.0, 0.55, uv.x) * smoothstep(1.0, 0.9, uv.x), near_ = mix(0.5, 1.0, smoothstep(-0.9, 0.5, w.z));
  float v = abs(uv.y);
  vec3 c;
  if (glow > 0.5) { float line = exp(-v * 4.2) * (1.0 - v); c = (mix(mid, hot, line) * line + mid * (1.0 - v) * 0.12) * 1.15; }
  else { float streak = texture(noises, vec2(uv.x * 1.6 - time * 0.55, uv.y * 0.22 + dice.x)).r; c = mix(mid, hot, 0.3) * (1.0 - v * v) * smoothstep(0.35, 0.8, streak) * 0.36; }
  c *= tail * near_;
  color = vec4(c, max(c.r, max(c.g, c.b)) * 0.9);
}`,
  geometry: 'fita',
  count: loops * 4,
  steps: 64,
  colors,
  p: [1.08, 3.1, 0.34, 0.05],
  q: [0.8, 0, 0, 64],
  ...options,
});

/**
 * Raio: uma linha quebrada em 3D, com ramos, que acende e some. Cada quatro tiras são um raio: o tronco e três ramos.
 * P: raio, altura, quantas vezes por segundo e grossura. Q: 0, em volta do corpo; 1, do chão para cima; 2, pelo chão.
 */
export const bolts = (
  colors: Colors,
  count: number,
  kind: 0 | 1 | 2,
  options: Tuning = {},
): Layer => ({
  vertex: STRIP(`
float crack(float x, float k) {
  float v = 0.0, a = 1.0;
  for (int i = 0; i < 4; i++) { float c = floor(x); v += a * (mix(hash(c + k), hash(c + 1.0 + k), fract(x)) - 0.5); x = x * 2.17 + 3.1; k += 11.7; a *= 0.55; }
  return v;
}
vec3 trunk(float u, float k, vec4 r) {
  vec3 j = vec3(crack(u * 4.0, k), crack(u * 4.0, k + 40.0), crack(u * 4.0, k + 80.0)) * smoothstep(0.0, 0.08, u) * mix(1.0, smoothstep(1.0, 0.9, u), step(Q.x, 0.5));
  float a = r.x * TAU;
  if (Q.x < 0.5) {
    a += (u - 0.5) * (1.5 + 1.4 * r.y) * (r.w > 0.5 ? 1.0 : -1.0);
    float far = P.x * (0.72 + 0.25 * r.z) + j.x * 0.34;
    return vec3(cos(a) * far, P.y * (0.12 + 0.68 * r.w) + (u - 0.5) * (r.y - 0.5) * 2.4 + j.y * 0.5, sin(a) * far);
  }
  if (Q.x < 1.5) {
    float far = P.x * (0.75 + 0.4 * r.y);
    return vec3(cos(a) * far, 0.0, sin(a) * far) + vec3((r.z - 0.5) * 0.9 * u, u * P.y * (0.7 + 0.35 * r.w), 0.0) + j * vec3(0.62, 0.2, 0.3);
  }
  float far = 0.22 + u * P.x * (0.75 + 0.5 * r.y);
  a += j.x * 0.8;
  return vec3(cos(a) * far, 0.02, sin(a) * far);
}
float now_, age;
vec3 path(float u) {
  float one = floor(float(gl_InstanceID) / 4.0) + seed * 7.0, part = mod(float(gl_InstanceID), 4.0);
  float beat = time * P.z * (0.7 + 0.6 * hash(one)) + hash(one + 2.0) * 9.0, turn_ = floor(beat);
  age = fract(beat); now_ = hash(one * 3.1 + turn_ * 1.7);
  vec4 r = hash4(one * 5.3 + turn_ * 2.9);
  float k = turn_ * 3.7 + one * 9.1 + floor(age * 5.0) * 1.9;
  vec3 p = trunk(part < 0.5 ? u : 0.22 + 0.2 * part, k, r);
  if (part > 0.5) {
    vec3 off = (vec3(hash(k + part), hash(k + part + 5.0), hash(k + part + 9.0)) - 0.5) * vec3(1.6, Q.x > 1.5 ? 0.0 : 1.5, 1.2);
    vec3 j = vec3(crack(u * 3.0, k + part * 20.0), crack(u * 3.0, k + part * 30.0), 0.0) * 0.32 * u;
    p += off * u * (0.4 + 0.3 * hash(k + part * 3.0)) + (Q.x > 1.5 ? vec3(j.x, 0.0, j.y) : j);
  }
  return p;
}
float wide(float u) {
  float part = mod(float(gl_InstanceID), 4.0);
  float flash = age < 0.42 ? pow(1.0 - age / 0.42, 0.8) * (0.72 + 0.28 * step(0.5, fract(age * 21.0))) : 0.0;
  glow = now_ < 0.72 ? flash * (part < 0.5 ? 1.0 : 0.72) : 0.0;
  float thin = part < 0.5 ? 1.0 - 0.45 * u : 0.55 * (1.0 - u);
  return glow <= 0.0 ? 0.0 : P.w * thin;
}`),
  fragment: `${HEAD}
void main() {
  if (w.z * side < 0.0 || glow <= 0.0) discard;
  float d = abs(uv.y), core = smoothstep(0.16, 0.06, d), near = exp(-d * 7.0), far = exp(-d * 2.6) * (1.0 - d);
  vec3 c = (vec3(1.0) * core + hot * near * 0.9 + mid * far * 0.42) * glow;
  color = vec4(min(c, vec3(1.0)), clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0));
}`,
  geometry: 'fita',
  count: count * 4,
  steps: 40,
  colors,
  p: [1.0, 3.0, 1.6, 0.09],
  q: [kind, 0, 0, 40],
  ...options,
});

/**
 * Água: um jato grosso que sobe em volta do corpo, com espuma e reflexo. P: raio, altura, voltas por segundo e grossura.
 * Q: quantas voltas dá.
 */
export const water = (colors: Colors, count = 2, options: Tuning = {}): Layer => ({
  vertex: `
layout(location = 0) in vec3 pos;
out vec3 w, n; out vec2 uv; out float end_;
float k;
vec3 path(float u) {
  float a = u * Q.x * TAU + time * P.z * TAU + k * TAU;
  float far = P.x * (1.02 + 0.14 * sin(u * 5.0 + time * 1.3 + k * 9.0)) * mix(1.08, 0.86, u);
  return vec3(cos(a) * far, 0.10 + P.y * (0.96 * u + 0.05 * sin(u * 11.0 - time * 2.6 + k * 5.0)), sin(a) * far);
}
void main() {
  float id = float(gl_InstanceID); k = id / float(${String(count)}) + 0.13;
  float u = pos.x, v = pos.y * TAU;
  vec3 p = path(u), t = normalize(path(u + 0.004) - p), out_ = normalize(vec3(p.x, 0.0, p.z) + 1e-5), up = normalize(cross(t, out_));
  float swell = texture(noises, vec2(u * 1.3 - time * 0.35 + k, pos.y)).r;
  float thick = P.w * (0.45 + 1.0 * swell) * smoothstep(0.0, 0.35, u) * (1.0 - pow(u, 6.0) * 0.55) * (0.9 + 0.2 * sin(u * 17.0 - time * 6.0 + k * 7.0));
  n = normalize(out_ * cos(v) * 1.35 + up * sin(v));
  p += (out_ * cos(v) * 0.62 + up * sin(v) * 1.3) * thick;
  p.xz = spin(-turn) * p.xz; n.xz = spin(-turn) * n.xz;
  w = p; uv = vec2(u, pos.y); end_ = smoothstep(0.93, 1.0, u);
  gl_Position = project(p);
}`,
  fragment: `
in vec3 w, n; in vec2 uv; in float end_; out vec4 color;
void main() {
  if (w.z * side < 0.0 || !gl_FrontFacing) discard;
  vec3 m = normalize(n);
  // As ondulações correm no sentido do jato.
  float a = texture(noises, vec2(uv.x * 1.5 - time * 0.55, uv.y * 0.75 + uv.x * 0.6)).r, b = texture(noises, vec2(uv.x * 3.2 - time * 0.95, uv.y * 1.5 + 0.4)).g;
  float vein = abs(a - 0.5) * 2.0;
  m = normalize(m + vec3(a - 0.5, b - 0.5, 0.0) * 1.6);
  float face = clamp(m.z, 0.0, 1.0), edge = pow(1.0 - face, 2.0), up = m.y * 0.5 + 0.5;
  vec3 c = mix(dark, mid, smoothstep(0.05, 0.8, up * 0.7 + b * 0.35));
  c = mix(c, hot, edge * 0.55 + smoothstep(0.13, 0.0, vein) * 0.34);
  float foam = smoothstep(0.66, 0.78, b * 0.75 + edge * 0.22 + smoothstep(0.25, 0.0, uv.x) * 0.3 + end_ * 0.4);
  float shine = pow(max(dot(m, normalize(vec3(-0.35, 0.75, 0.62))), 0.0), 30.0);
  c = mix(c, vec3(0.94, 1.0, 1.0), foam * 0.85) + vec3(1.0) * shine;
  float alpha = clamp(0.44 + edge * 0.36 + foam * 0.45 + shine * 0.5, 0.0, 1.0) * smoothstep(0.0, 0.14, uv.x + (b - 0.5) * 0.1);
  alpha *= smoothstep(0.02, 0.12, 1.0 - uv.x + (a - 0.5) * 0.22);
  if (alpha < 0.03) discard;
  color = vec4(min(c, vec3(1.0)) * alpha, alpha);
}`,
  geometry: 'tubo',
  count,
  colors,
  solid: true,
  p: [1.0, 2.8, 0.24, 0.122],
  q: [1.25],
  ...options,
});

/** Cortinas de luz atrás, como a aurora no céu. P: largura, altura, velocidade e de que altura saem. */
export const curtain = (colors: Colors, count = 3, options: Tuning = {}): Layer => ({
  vertex: `
out vec2 uv; out vec3 w; out float id;
void main() {
  id = float(gl_InstanceID);
  float u = float(gl_VertexID >> 1) / Q.w, v = float(gl_VertexID & 1), t = time * P.z;
  float x = (u * 2.0 - 1.0) * P.x;
  vec3 p = vec3(x + 0.22 * sin(u * 9.0 + t * 1.7 + id * 2.0), P.w + 0.24 * id + 0.18 * sin(u * 5.0 + t + id) + v * P.y * (0.75 + 0.25 * sin(u * 7.0 + t * 1.3 + id * 1.7)), -0.55 - id * 0.3 + 0.3 * sin(u * 6.0 + t * 0.8 + id * 1.3));
  p.x += v * 0.16 * sin(u * 4.0 + t);
  uv = vec2(u, v); w = p;
  gl_Position = project(p);
}`,
  fragment: `
in vec2 uv; in vec3 w; in float id; out vec4 color;
void main() {
  float ray = texture(noises, vec2(uv.x * 1.6 + id * 0.3 + time * 0.02, time * 0.03 + uv.y * 0.05)).r;
  float fine = texture(noises, vec2(uv.x * 5.5 - time * 0.03, id * 0.3 + uv.y * 0.04)).g;
  float light = smoothstep(0.28, 0.85, ray * 0.75 + fine * 0.35);
  float fall = smoothstep(0.0, 0.07, uv.y) * pow(clamp(1.0 - uv.y, 0.0, 1.0), 1.35);
  float ends = smoothstep(0.0, 0.2, uv.x) * smoothstep(1.0, 0.8, uv.x);
  vec3 c = mix(mix(hot, mid, smoothstep(0.0, 0.32, uv.y)), dark, smoothstep(0.25, 0.9, uv.y));
  c *= light * fall * ends * (1.0 - id * 0.2) * 1.5;
  c += hot * smoothstep(0.06, 0.02, abs(uv.y - 0.05)) * ends * light * 0.5;
  color = vec4(min(c, vec3(1.0)), clamp(max(c.r, max(c.g, c.b)) * 0.8, 0.0, 1.0));
}`,
  geometry: 'fita',
  count,
  steps: 72,
  colors,
  only: -1,
  p: [1.75, 2.5, 0.6, 0.35],
  q: [0, 0, 0, 72],
  ...options,
});

/** O caminho de quem voa em volta deixando rastro: almas, aviões e peixes. `id` escolhe a volta de cada um. */
export const ORBIT = `
vec3 orbit(float id, float t) {
  vec4 r = hash4(id * 3.7 + 1.0);
  float a = id / Q.z * TAU + t * P.z * TAU * (0.85 + 0.3 * r.x), tip = (r.y - 0.5) * 0.9;
  float far = P.x * (0.88 + 0.24 * r.z + 0.06 * sin(t * 1.1 + r.w * TAU));
  return vec3(cos(a) * far, P.y * (0.2 + 0.68 * fract(id * 0.618 + 0.2)) + sin(a + r.w * TAU) * tip * far * 0.55 + sin(t * 1.7 + r.x * TAU) * Q.y, sin(a) * far);
}`;
/** O rastro. P: raio, altura, voltas por segundo e grossura. Q: comprimento em segundos, oscilação e quantos são. R: tracejado. */
export const trails = (colors: Colors, count: number, options: Tuning = {}): Layer => ({
  vertex: STRIP(`${ORBIT}
vec3 path(float u) { return orbit(float(gl_InstanceID), time - (1.0 - u) * Q.x); }
float wide(float u) { return P.w * (R.x > 0.0 ? 1.0 : pow(u, 1.4)); }`),
  fragment: `${HEAD}
void main() {
  if (w.z * side < 0.0) discard;
  float line = R.x > 0.0 ? smoothstep(0.9, 0.5, abs(uv.y)) * step(0.45, fract(uv.x * R.x - time * 0.0)) : exp(-uv.y * uv.y * 4.0) * (1.0 - abs(uv.y));
  float wave = R.x > 0.0 ? 1.0 : 0.6 + 0.6 * texture(noises, vec2(uv.x * 1.5 - time * 0.9, dice.x)).r;
  float tail = pow(uv.x, R.x > 0.0 ? 1.0 : 1.7);
  vec3 c = mix(mid, hot, tail * line) * line * tail * wave * (R.x > 0.0 ? 0.75 : 1.0);
  color = vec4(c, max(c.r, max(c.g, c.b)));
}`,
  geometry: 'fita',
  count,
  steps: 48,
  colors,
  p: [1.1, 2.8, 0.2, 0.09],
  q: [1.1, 0.08, count, 48],
  ...options,
});
/** A cabeça de cada alma: uma chama redonda, com dois olhos. */
export const souls = (colors: Colors, count: number, options: Tuning = {}): Layer => ({
  vertex: `
out vec2 uv; out float k; out float look;
${ORBIT}
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  k = float(gl_InstanceID);
  vec3 p = orbit(k, time), q = orbit(k, time + 0.05);
  p.xz = spin(-turn) * p.xz; q.xz = spin(-turn) * q.xz;
  look = clamp((q.x - p.x) * 9.0, -0.3, 0.3);
  uv = c;
  gl_Position = p.z * side < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : project(p + vec3(c * P.w * 2.7 * (1.0 + p.z * 0.12), 0.0));
}`,
  fragment: `
in vec2 uv; in float k; in float look; out vec4 color;
void main() {
  // Gota de fogo: redonda embaixo e com a ponta para cima, que balança.
  float lick = texture(noises, vec2(k * 0.31 + uv.y * 0.10, time * 0.24)).r - 0.5;
  vec2 q = vec2(uv.x + lick * smoothstep(-0.1, 0.9, uv.y) * 0.75, uv.y + 0.26);
  float wide = q.y < 0.0 ? sqrt(max(0.0, 1.0 - q.y * q.y / 0.17)) * 0.41 : 0.41 * pow(max(0.0, 1.0 - q.y / 1.08), 1.25);
  float d = abs(q.x) / max(wide, 0.001);
  float in_ = smoothstep(1.0, 0.86, d) * step(0.004, wide), halo = pow(max(0.0, 1.0 - length(uv * vec2(1.0, 0.9))), 2.0);
  vec3 c = mix(mix(hot, mid, smoothstep(0.1, 0.95, d)), mid, smoothstep(0.1, 0.8, q.y) * 0.7);
  c = mix(c, vec3(1.0), smoothstep(0.42, 0.0, length(q * vec2(1.0, 0.9))) * 0.55);
  vec2 e = vec2(abs(uv.x - look * 0.5) - 0.135, uv.y + 0.24);
  float shut = step(fract(time * 0.21 + k * 0.37), 0.04);
  float eye = smoothstep(0.075, 0.055, length(e * vec2(1.0, mix(0.62, 6.0, shut))));
  float mouth = smoothstep(0.05, 0.03, length((uv - vec2(look * 0.5, -0.43)) * vec2(1.0, 1.5)));
  c = mix(c, dark * 0.35, max(eye, mouth) * 0.95);
  color = over(vec4(c, 1.0) * in_ * 0.96, vec4(mid, 0.8) * halo * 0.6);
}`,
  geometry: 'quadro',
  count,
  colors,
  p: [1.1, 2.8, 0.2, 0.09],
  q: [1.1, 0.08, count, 0],
  ...options,
});
