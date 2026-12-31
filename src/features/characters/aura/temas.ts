import type { Tuning } from './campo';
import { HEAD, ORBIT, STRIP } from './fitas';
import type { Colors, Layer } from './motor';
import { object } from './objetos';
import { floor, upright } from './discos';

/** O que só aparece numa skin ou numa festa: tentáculos, galáxia, lanternas, bandeirinhas, tambores e o resto. */

const SOFT = `float key = max(dot(m, LIGHT), 0.0), rim = pow(1.0 - abs(m.z), 2.2), shine = pow(max(dot(reflect(vec3(0.0, 0.0, -1.0), m), LIGHT), 0.0), 24.0);`;
const FLOAT = `
void pose(float id) {
  center = orbit(id, time);
  float size = P.w * (0.8 + 0.4 * hash(id + 6.0));
  frame = rz(0.12 * sin(time * 1.2 + id * 2.0)) * ry(time * 0.4 * (hash(id) - 0.3) + id);
  scale = vec3(size); glow = mod(id, 3.0);
`;
const ball = (shape: string, fragment: string, base: Required<Omit<Tuning, 'only'>>) =>
  object('esfera', `${ORBIT}${FLOAT}${shape}\n}`, fragment, { ...base, solid: true });

/** Lanternas de papel, acesas por dentro. P: raio, altura, voltas por segundo e tamanho. */
export const lanterns = ball(
  'form = pos * vec3(1.0, 0.86, 1.0); form.xz *= 1.0 + 0.03 * cos(atan(pos.x, pos.z) * 14.0); form.y = clamp(form.y, -0.74, 0.74);',
  `
  float ribs = 0.5 + 0.5 * cos(atan(near.x, near.z) * 14.0), cap = step(0.70, abs(near.y) * 0.86 + 0.02);
  float lit_ = pow(max(m.z, 0.0), 0.7) * (0.85 + 0.15 * sin(time * 5.0 + id * 3.0));
  vec3 c = mix(dark, mid, 0.3 + 0.7 * lit_) * (0.72 + 0.28 * ribs) + hot * lit_ * lit_ * 0.55;
  c = mix(c, hot * (0.45 + 0.55 * max(dot(m, LIGHT), 0.0)), cap);
  float belt = smoothstep(0.05, 0.03, abs(abs(near.y) - 0.60)); c = mix(c, hot, belt * 0.8);
  color = vec4(min(c, vec3(1.0)), 1.0);`,
  { p: [1.3, 2.9, 0.045, 0.17], q: [0, 0.08, 6], r: [] },
);
/** Ovos pintados. */
export const eggs = ball(
  'form = pos * vec3(1.0 - 0.16 * pos.y, 1.28, 1.0 - 0.16 * pos.y); frame = rz(0.5 * sin(time * 0.8 + id * 2.0)) * ry(time * 0.7 + id * 1.3);',
  `
  ${SOFT}
  float a = atan(near.x, near.z), zig = abs(fract(a * 6.0 / TAU) - 0.5) * 0.26;
  vec3 base = glow < 0.5 ? mid : glow < 1.5 ? hot : dark, line = glow < 0.5 ? hot : glow < 1.5 ? mid : hot;
  float bands = smoothstep(0.05, 0.03, abs(near.y - 0.32 - zig + 0.12)) + smoothstep(0.05, 0.03, abs(near.y + 0.38 + zig - 0.12));
  float dots = smoothstep(0.13, 0.10, length(vec2((fract(a * 7.0 / TAU) - 0.5) * 0.9, near.y + 0.02)));
  vec3 c = mix(base, line, clamp(bands + dots, 0.0, 1.0)) * (0.62 + 0.48 * key) + vec3(1.0) * shine * 0.45 + base * rim * 0.2;
  color = vec4(min(c, vec3(1.0)), 1.0);`,
  { p: [1.25, 2.6, 0.05, 0.13], q: [0, 0.12, 7], r: [] },
);
/** Bolas de Natal: vermelhas, douradas e verdes, com o gancho. */
export const baubles = ball(
  'form = pos;',
  `
  ${SOFT}
  vec3 base = glow < 0.5 ? dark : glow < 1.5 ? mid : hot;
  float cap = step(0.90, near.y), band = smoothstep(0.17, 0.15, abs(near.y)) * step(0.5, hash(id + 2.0));
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), m); float sky = smoothstep(-0.2, 0.9, r.y);
  vec3 c = base * (0.28 + 0.62 * key + 0.35 * sky) + vec3(1.0) * shine * 0.95 + base * rim * 0.45;
  c = mix(c, vec3(1.0, 0.97, 0.9) * (0.7 + 0.4 * key), band * (0.6 + 0.4 * sin(atan(near.x, near.z) * 20.0)));
  c = mix(c, vec3(0.95, 0.78, 0.4) * (0.5 + 0.7 * key), cap);
  color = vec4(min(c, vec3(1.0)), 1.0);`,
  { p: [1.28, 2.9, 0.05, 0.115], q: [0, 0.1, 8], r: [] },
);
/** Planetas com faixas e o ar em volta. */
export const planets = ball(
  'form = pos; scale *= 0.7 + 0.6 * hash(id + 8.0); frame = rz(0.4) * ry(time * 0.5 + id);',
  `
  ${SOFT}
  float band = texture(noises, vec2(near.y * 0.55 + id * 0.3, atan(near.x, near.z) * 0.05 + id * 0.2)).r;
  vec3 base = glow < 0.5 ? mix(dark, mid, band * 1.5) : glow < 1.5 ? mix(mid, hot, band * 1.3) : mix(dark, hot, smoothstep(0.35, 0.7, band));
  vec3 c = base * (0.10 + 1.0 * smoothstep(-0.1, 0.8, dot(m, LIGHT))) + mid * rim * 0.8;
  color = vec4(min(c, vec3(1.0)), 1.0);`,
  { p: [1.3, 2.7, 0.04, 0.15], q: [0, 0.05, 6], r: [] },
);
/** Contas de oração, num cordão que gira. P: raio, altura, voltas por segundo e tamanho. Q: quantas são e quanto tomba. */
export const beads = object(
  'esfera',
  `void pose(float id) {
  float a = id / Q.x * TAU + time * P.z * TAU;
  center = vec3(cos(a) * P.x, P.y + sin(a + 0.6) * Q.y + 0.04 * sin(time * 1.4), sin(a) * P.x);
  scale = vec3(P.w * (mod(id, 9.0) < 0.5 ? 1.5 : 1.0)); glow = mod(id, 9.0) < 0.5 ? 1.0 : 0.0;
}`,
  `
  ${SOFT}
  float mark = glow * smoothstep(0.34, 0.28, abs(length(near.xy) - 0.42)) * step(0.0, near.z);
  vec3 c = mix(dark, mid, 0.2 + 0.7 * key) + hot * shine * 0.8 + mid * rim * 0.5;
  c = mix(c, hot, mark * 0.9 + glow * 0.25);
  color = vec4(min(c, vec3(1.0)), 1.0);`,
  { p: [1.12, 1.75, 0.05, 0.085], q: [36, 0.3], r: [], solid: true },
);
/** Abóbora acesa, com a cara virada para quem olha. */
export const pumpkins = ball(
  'float rib = 1.0 + 0.07 * cos(atan(pos.x, pos.z) * 9.0); form = pos * vec3(rib, 0.8, rib); frame = rz(0.16 * sin(time * 1.1 + id * 2.0)) * ry(turn + 0.5 * sin(time * 0.6 + id));',
  `
  ${SOFT}
  vec2 q = near.xy * vec2(1.0, 0.8); float front_ = step(0.15, near.z);
  vec2 e = vec2(abs(q.x) - 0.33, q.y - 0.17); float eye = step(-0.13, e.y) * step(abs(e.x) + e.y * 0.75, 0.125);
  float nose = step(abs(q.x) + (q.y + 0.09) * 0.8, 0.06) * step(-0.14, q.y);
  float smile = q.x * q.x * 0.55 - 0.42, teeth = step(0.5, fract(q.x * 4.2)) * 0.07;
  float mouth = step(smile, q.y) * step(q.y, smile + 0.19 - teeth) * step(abs(q.x), 0.56);
  float carved = clamp(eye + nose + mouth, 0.0, 1.0) * front_;
  float ribs = 0.5 + 0.5 * cos(atan(near.x, near.z) * 9.0), flame = 0.8 + 0.2 * sin(time * 9.0 + id * 4.0) * sin(time * 5.3);
  vec3 c = mix(dark, mid, 0.25 + 0.65 * key) * (0.62 + 0.38 * ribs) + mid * rim * 0.25;
  c = mix(c, mix(hot, vec3(1.0), 0.3) * flame, carved);
  c = mix(c, vec3(0.24, 0.42, 0.16) * (0.5 + key), step(0.93, near.y));
  color = vec4(min(c, vec3(1.0)), 1.0);`,
  { p: [1.3, 2.4, 0.04, 0.24], q: [0, 0.1, 4], r: [] },
);

/** Morcegos que batem as asas. P: raio, altura, voltas por segundo e tamanho. */
export const bats = object(
  'morcego',
  `${ORBIT}
void pose(float id) {
  center = orbit(id, time);
  vec3 way = normalize(orbit(id, time + 0.06) - center), up = vec3(0.0, 1.0, 0.0), x = normalize(cross(up, way));
  frame = mat3(x, cross(way, x), way);
  form.y += abs(pos.x) * sin(time * (11.0 + 3.0 * hash(id)) + id * 2.0 - abs(pos.x) * 1.4) * 0.62;
  scale = vec3(P.w * (0.7 + 0.6 * hash(id + 4.0)));
}`,
  `
  float edge = smoothstep(0.55, 1.0, abs(near.x));
  float bone = smoothstep(0.035, 0.0, abs(fract(abs(near.x) * 3.2 + near.z * 1.4) - 0.5) - 0.02);
  vec3 c = mix(dark, mid, 0.28 + 0.34 * abs(m.y) + bone * 0.18) + mid * edge * 0.55 + hot * edge * edge * 0.25;
  float eye = smoothstep(0.04, 0.02, length(vec2(abs(near.x) - 0.045, near.y - 0.03))) * step(0.1, near.z);
  c = mix(c, hot, eye);
  color = vec4(min(c, vec3(1.0)), 1.0);`,
  { p: [1.35, 3.2, 0.14, 0.3], q: [0, 0.22, 9], r: [], solid: true },
);

/** Tambores em arco, atrás: batem um depois do outro. P: raio, altura do meio, batidas por segundo e tamanho. */
export const drums = object(
  'tambor',
  `void pose(float id) {
  float a = (id / (Q.x - 1.0) - 0.5) * 4.1;
  float hit = fract(time * P.z - id / Q.x), pop = exp(-hit * 7.0);
  center = vec3(sin(a) * P.x, P.y + cos(a) * P.x, -0.85);
  scale = vec3(P.w, P.w, P.w * 0.7) * (1.0 + pop * 0.12);
  frame = rz(-a); glow = pop;
}`,
  `
  ${SOFT}
  float skin = step(near.z, 0.51) * step(0.495, near.z), r = length(near.xy);
  float pins = step(1.5, uv.x) * smoothstep(0.35, 0.45, abs(uv.y)) * step(0.5, fract(atan(near.y, near.x) * 12.0 / TAU));
  vec3 c = mix(dark * 0.5, dark, 0.3 + 0.7 * key) + mid * rim * 0.3 + hot * pins * 0.5;
  // O sinal de raio pintado na pele.
  vec2 q = near.xy / 0.62; float bolt = step(abs(q.x - 0.24 * q.y + (q.y > 0.0 ? 0.16 : -0.16)), 0.17 * (1.0 - abs(q.y))) * step(abs(q.y), 0.9);
  vec3 hide = mix(vec3(0.92, 0.88, 0.78), vec3(0.75, 0.68, 0.55), smoothstep(0.3, 0.86, r)) * (0.7 + 0.3 * key);
  hide = mix(hide, mix(dark, mid, 0.5), max(bolt, smoothstep(0.03, 0.015, abs(r - 0.72))));
  c = mix(c, mix(hide, hot, glow * 0.75), skin) + mid * glow * 0.4;
  color = vec4(min(c, vec3(1.0)), 1.0);`,
  { p: [1.45, 1.95, 0.5, 0.2], q: [9], r: [], solid: true },
);
/** O aro que segura os tambores. P: raio e altura do meio. */
export const hoop = (colors: Colors): Layer => ({
  vertex: STRIP(`
vec3 path(float u) { float a = (u - 0.5) * 4.5; return vec3(sin(a) * P.x, P.y + cos(a) * P.x, -0.95); }
float wide(float u) { return P.z; }`),
  fragment: `${HEAD}
void main() {
  if (w.z * side < 0.0) discard;
  float v = abs(uv.y);
  color = vec4(mix(hot, dark, smoothstep(0.1, 1.0, v)), 1.0) * smoothstep(1.0, 0.85, v);
}`,
  geometry: 'fita',
  count: 1,
  steps: 64,
  colors,
  p: [1.45, 1.95, 0.035],
  q: [0, 0, 0, 64],
});

/** Tentáculos que saem do chão e se enrolam. P: raio, altura, velocidade e grossura. */
export const tentacles = (colors: Colors, count = 5, options: Tuning = {}): Layer => ({
  vertex: `
layout(location = 0) in vec3 pos;
out vec3 w, n; out vec2 uv; out float k;
vec3 path(float u) {
  float t = time * P.z, a = (k - 0.5) * 4.3 + 3.1416 * 1.5, long_ = P.y * (0.72 + 0.4 * hash(k * 9.0));
  float far = P.x * (0.92 + 0.35 * sin(u * 3.0 + t + k * 7.0) * u);
  vec3 p = vec3(cos(a) * far, -0.05 + long_ * (1.0 - pow(1.0 - u, 1.5)), sin(a) * far * 0.9 - 0.15);
  // A ponta se enrola.
  float c = smoothstep(0.55, 1.0, u), r = 0.34 * c * (1.0 - 0.45 * c), b = c * 5.4 + sin(t * 1.3 + k * 5.0) * 0.5, way = k > 0.5 ? 1.0 : -1.0;
  p += vec3(way * sin(b), cos(b) - 1.0, 0.25 * sin(b * 0.7)) * r;
  p.x += 0.17 * sin(u * 5.0 - t * 1.6 + k * 11.0) * u;
  return p;
}
void main() {
  k = (float(gl_InstanceID) + 0.5) / float(${String(count)});
  float u = pos.x, v = pos.y * TAU;
  vec3 p = path(u), t = normalize(path(u + 0.004) - p + 1e-6), z = normalize(cross(t, vec3(0.0, 0.0, 1.0)) + 1e-6), y = cross(z, t);
  float thick = P.w * pow(1.0 - u * 0.93, 0.85) * (1.0 + 0.05 * sin(u * 60.0));
  n = z * cos(v) + y * sin(v);
  p += n * thick;
  p.xz = spin(-turn) * p.xz; n.xz = spin(-turn) * n.xz;
  w = p; uv = vec2(u, pos.y);
  gl_Position = project(p);
}`,
  fragment: `
in vec3 w, n; in vec2 uv; in float k; out vec4 color;
const vec3 LIGHT = normalize(vec3(-0.42, 0.72, 0.62));
void main() {
  if (w.z * side < 0.0) discard;
  vec3 m = normalize(n);
  float key = max(dot(m, LIGHT), 0.0), rim = pow(1.0 - abs(m.z), 2.0), wet = pow(max(dot(reflect(vec3(0.0, 0.0, -1.0), m), LIGHT), 0.0), 20.0);
  float spot = texture(noises, vec2(uv.x * 2.2, uv.y * 0.6 + k)).b;
  vec3 c = mix(dark * 0.55, mid, 0.15 + 0.75 * key) * (0.78 + 0.4 * spot) + hot * rim * 0.32 + vec3(1.0) * wet * 0.5;
  // Ventosas em duas fileiras, do lado de dentro.
  float inner = abs(fract(uv.y + 0.5) - 0.5) * 6.2832, along = uv.x * 34.0;
  vec2 q = vec2(fract(along) - 0.5, (inner - 0.55) * 1.1);
  float cup = smoothstep(0.40, 0.33, length(q)), hole = smoothstep(0.20, 0.13, length(q));
  c = mix(c, hot * (0.55 + 0.5 * key), cup * 0.9 * step(uv.x, 0.94)); c = mix(c, dark * 0.8, hole * 0.8 * step(uv.x, 0.94));
  color = vec4(min(c, vec3(1.0)), 1.0) * smoothstep(-0.02, 0.05, uv.x);
}`,
  geometry: 'tubo',
  count,
  colors,
  solid: true,
  p: [1.3, 2.8, 0.7, 0.17],
  ...options,
});

/** Galáxia no chão, em espiral. P: raio, altura, voltas e força. */
export const galaxy = floor(
  `
  float a = atan(q.y, q.x) + time * P.z, arm = 0.5 + 0.5 * cos(a * 2.0 + log(r + 0.05) * 5.2);
  float n = texture(noises, vec2(a / TAU * 2.0 + log(r + 0.05) * 0.4, r * 0.7)).r, grain = texture(noises, spin(time * P.z) * q * 1.7).b;
  float dust = pow(arm, 1.6) * (0.35 + 1.1 * n) * smoothstep(1.0, 0.45, r) * smoothstep(0.02, 0.2, r);
  float core = exp(-r * 7.5);
  float stars = smoothstep(0.86, 0.93, grain) * smoothstep(1.0, 0.7, r) * (0.6 + 0.4 * sin(time * 4.0 + grain * 60.0));
  vec3 c = (mix(dark, mid, dust) * dust * 1.5 + mix(mid, hot, 0.7) * core * 1.4 + hot * dust * dust * 0.8 + vec3(1.0) * stars * 0.9) * P.w;
  color = vec4(min(c, vec3(1.0)), clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0));`,
  [1.55, 0.02, 0.14, 1],
);
/** Pingos que abrem anéis na água. P: raio, altura e quantos. */
export const drops = floor(
  `
  vec2 g = q * P.z; float light = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 cell = floor(g) + vec2(x, y); float k = dot(cell, vec2(12.7, 4.3)), beat = time * 1.7 + hash(k) * 7.0, t = fract(beat);
    vec2 at_ = cell + 0.5 + (hash2(k + floor(beat) * 3.1) - 0.5) * 0.7;
    light += smoothstep(0.07, 0.0, abs(length(g - at_) - t * 0.55)) * (1.0 - t) * (1.0 - t);
  }
  vec3 c = mix(mid, hot, light) * light * smoothstep(1.0, 0.7, r);
  color = vec4(min(c, vec3(1.0)), clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0));`,
  [1.4, 0, 5],
);

/** Sol nascendo atrás: raios compridos e curtos, e o aro. P: raio, altura e força. */
export const sunrise = upright(
  `
  float a = atan(q.y, q.x), slow = a + time * 0.05;
  float long_ = pow(abs(cos(slow * 8.0)), 26.0), short_ = pow(abs(cos(slow * 8.0 + 1.5708)), 40.0);
  float ray = long_ * smoothstep(1.0, 0.40, r) + short_ * smoothstep(0.74, 0.40, r);
  float shimmer = 0.7 + 0.6 * texture(noises, vec2(slow * 1.3, r * 0.3 - time * 0.12)).r;
  float ring_ = smoothstep(0.012, 0.004, abs(r - 0.40)) + 0.7 * smoothstep(0.006, 0.002, abs(r - 0.435)) + 0.5 * exp(-abs(r - 0.40) * 26.0);
  float haze = exp(-max(r - 0.3, 0.0) * 5.0) * 0.32;
  vec3 c = mix(mid, hot, ray) * ray * shimmer * smoothstep(0.38, 0.44, r) + hot * ring_ + mid * haze;
  c *= P.z;
  color = vec4(min(c, vec3(1.0)), clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0));`,
  [2.0, 2.15, 1],
  [0, -0.9, 0],
);
/** Lua minguante. P: raio, altura e força. */
export const crescent = upright(
  `
  const float DISC = 0.46;
  vec2 g = spin(-0.5) * q; float bite = length(g - vec2(0.19, 0.07));
  float n = texture(noises, g * 0.7).b, moon = smoothstep(DISC, DISC - 0.01, r) * smoothstep(0.395, 0.41, bite);
  float glow_ = exp(-max(r - DISC, 0.0) * 7.0) * smoothstep(0.7, -0.5, g.x) * 0.55 + exp(-abs(r - DISC) * 30.0) * smoothstep(0.4, -0.3, g.x) * 0.5;
  vec3 c = mix(mid, hot, 0.55 + 0.45 * smoothstep(0.35, 0.65, n)) * moon * (0.8 + 0.4 * smoothstep(0.0, -0.45, g.x)) + mid * glow_ * (1.0 - moon);
  c *= P.z * smoothstep(1.0, 0.7, r);
  color = vec4(min(c, vec3(1.0)), clamp(max(moon * 0.97, max(c.r, max(c.g, c.b))), 0.0, 1.0));`,
  [1.95, 2.2, 1],
  [0, -0.9, 0],
);

/** Pisca-pisca enrolado em volta do corpo. P: raio, altura, quantas voltas e tamanho da lâmpada. */
const HELIX = `
vec3 helix(float u) {
  float a = u * P.z * TAU + time * 0.25, far = P.x * (1.12 - 0.42 * u);
  return vec3(cos(a) * far, 0.15 + P.y * u + 0.03 * sin(u * 60.0), sin(a) * far);
}`;
export const bulbs = (colors: Colors, count = 46, options: Tuning = {}): Layer[] => [
  {
    vertex: STRIP(`${HELIX}
vec3 path(float u) { return helix(u); }
float wide(float u) { return 0.011; }`),
    fragment: `${HEAD}
void main() { if (w.z * side < 0.0) discard; color = vec4(0.10, 0.26, 0.15, 1.0); }`,
    geometry: 'fita',
    count: 1,
    steps: 220,
    colors,
    p: [1.12, 3.0, 3.5, 0.075],
    q: [0, 0, 0, 220],
    ...options,
  },
  {
    vertex: `
out vec2 uv; flat out float k; out float lit_;
${HELIX}
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  k = float(gl_InstanceID);
  vec3 p = helix((k + 0.5) / Q.x); p.y -= 0.05; p.xz = spin(-turn) * p.xz;
  lit_ = 0.35 + 0.65 * smoothstep(-0.3, 0.6, sin(time * 3.0 + k * 2.1));
  uv = c;
  gl_Position = p.z * side < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : project(p + vec3(c * P.w * (1.0 + p.z * 0.15), 0.0));
}`,
    fragment: `
in vec2 uv; flat in float k; in float lit_; out vec4 color;
void main() {
  float r = length(uv * vec2(1.35, 1.0)), core = smoothstep(0.42, 0.3, r), halo = pow(max(0.0, 1.0 - length(uv)), 2.0);
  float kind = mod(k, 4.0); vec3 base = kind < 0.5 ? dark : kind < 1.5 ? mid : kind < 2.5 ? hot : vec3(0.35, 0.62, 1.0);
  vec3 c = base * halo * lit_ * 0.9 + mix(base, vec3(1.0), 0.45 * lit_) * core * (0.35 + 0.65 * lit_);
  color = vec4(min(c, vec3(1.0)), clamp(max(core, max(c.r, max(c.g, c.b))), 0.0, 1.0));
}`,
    geometry: 'quadro',
    count,
    colors,
    p: [1.12, 3.0, 3.5, 0.075],
    q: [count],
    ...options,
  },
];

/** Bandeirinhas penduradas num cordão em roda. P: raio, altura, quantos nós e tamanho. Q: quantas bandeiras. */
const ROPE = `
vec3 rope(float u) {
  float a = u * TAU, sag = abs(sin(u * P.z * 3.14159));
  return vec3(cos(a) * P.x, P.y - 0.2 * sag + 0.02 * sin(time * 1.4 + a * 3.0), sin(a) * P.x);
}`;
export const bunting = (colors: Colors, count = 40, options: Tuning = {}): Layer[] => [
  {
    vertex: STRIP(`${ROPE}
vec3 path(float u) { return rope(u); }
float wide(float u) { return 0.011; }`),
    fragment: `${HEAD}
void main() { if (w.z * side < 0.0) discard; color = vec4(0.93, 0.87, 0.74, 1.0); }`,
    geometry: 'fita',
    count: 1,
    steps: 180,
    colors,
    p: [1.4, 3.35, 6, 0.1],
    q: [0, 0, 0, 180],
    ...options,
  },
  {
    vertex: `
out vec2 uv; out vec3 w; flat out float k; out float shade;
${ROPE}
void main() {
  vec2 c = vec2(float(gl_VertexID & 1) * 2.0 - 1.0, float(gl_VertexID >> 1));
  k = float(gl_InstanceID);
  float u = (k + 0.5) / Q.x, flap = sin(time * 2.4 + k * 1.3) * 0.28 * (1.0 - c.y);
  vec3 p = rope(u), next = rope(u + 0.002), way = normalize(next - p), out_ = normalize(vec3(p.x, 0.0, p.z));
  p += way * c.x * P.w + vec3(0.0, -1.0, 0.0) * (1.0 - c.y) * P.w * 2.5 + out_ * flap * P.w * 2.0;
  shade = 0.75 + 0.25 * cos(flap * 2.0 + c.x * 0.6);
  p.xz = spin(-turn) * p.xz; out_.xz = spin(-turn) * out_.xz;
  shade *= out_.z > 0.0 ? 1.0 : 0.62;
  uv = c; w = p;
  gl_Position = project(p);
}`,
    fragment: `
in vec2 uv; in vec3 w; flat in float k; in float shade; out vec4 color;
void main() {
  if (w.z * side < 0.0 || uv.y < 0.30 * (1.0 - abs(uv.x))) discard;
  float kind = mod(k, 5.0);
  vec3 c = kind < 0.5 ? dark : kind < 1.5 ? hot : kind < 2.5 ? vec3(0.16, 0.45, 0.86) : kind < 3.5 ? mid : vec3(0.16, 0.66, 0.36);
  color = vec4(c * shade, 1.0);
}`,
    geometry: 'quadro',
    count,
    colors,
    solid: true,
    p: [1.4, 3.35, 6, 0.075],
    q: [count],
    ...options,
  },
];

/** Serpentinas: fitas de papel em caracol, que descem. P: raio, altura, quanto duram e grossura. */
export const streamers = (colors: Colors, count = 9, options: Tuning = {}): Layer => ({
  vertex: STRIP(`
vec3 path(float u) {
  float k = float(gl_InstanceID), lasts = P.z * (0.8 + 0.5 * hash(k)), beat = time / lasts + hash(k + 3.0) * 5.0, t = fract(beat);
  vec4 r = hash4(k * 1.7 + floor(beat) * 2.3);
  float a = r.x * TAU, far = P.x * (0.75 + 0.4 * r.y), coil = u * TAU * 4.5 + time * 1.6 + r.w * TAU, open_ = 0.10 * (0.5 + u);
  glow = smoothstep(0.0, 0.1, t) * smoothstep(1.0, 0.8, t);
  return vec3(cos(a) * far + cos(coil) * open_, P.y * (1.1 - 0.95 * t) - u * 0.85, sin(a) * far + sin(coil) * open_);
}
float wide(float u) { return P.w; }`),
  fragment: `${HEAD}
void main() {
  if (w.z * side < 0.0) discard;
  float kind = floor(dice.x * 3.99); vec3 c = kind < 0.5 ? dark : kind < 1.5 ? mid : kind < 2.5 ? hot : vec3(0.18, 0.7, 0.42);
  float turn_ = 0.72 + 0.28 * sin(uv.x * TAU * 4.5 + time * 1.6);
  color = vec4(c * turn_, 1.0) * glow;
}`,
  geometry: 'fita',
  count,
  steps: 110,
  colors,
  p: [1.5, 3.7, 6, 0.028],
  q: [0, 0, 0, 110],
  ...options,
});

/** Meteoros que riscam o ar atrás e na frente. P: alcance, altura, quantos por segundo e grossura. */
export const meteors = (colors: Colors, count = 7, options: Tuning = {}): Layer => ({
  vertex: STRIP(`
vec3 path(float u) {
  float k = float(gl_InstanceID), beat = time * P.z * (0.7 + 0.6 * hash(k)) + hash(k + 3.0) * 7.0, t = fract(beat);
  vec4 r = hash4(k * 2.7 + floor(beat) * 1.9);
  float go = t * 1.5 - (1.0 - u) * 0.34;
  glow = smoothstep(0.0, 0.08, t) * smoothstep(0.95, 0.6, t);
  vec3 from = vec3((r.x - 0.2) * P.x * 1.7 + 0.5, P.y * (0.95 + 0.25 * r.y), (r.z - 0.62) * 2.0);
  return from + vec3(-1.7, -2.0 - 0.6 * r.w, 0.0) * go;
}
float wide(float u) { return P.w * pow(u, 1.6) * (0.6 + 0.8 * s.y); }`),
  fragment: `${HEAD}
void main() {
  if (w.z * side < 0.0) discard;
  float v = abs(uv.y), line = exp(-v * 3.0) * (1.0 - v), head_ = smoothstep(0.9, 1.0, uv.x);
  vec3 c = (mix(mid, hot, uv.x) * line * uv.x * uv.x + vec3(1.0) * head_ * exp(-v * 2.0)) * glow;
  color = vec4(min(c, vec3(1.0)), clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0));
}`,
  geometry: 'fita',
  count,
  steps: 24,
  colors,
  p: [1.5, 3.9, 0.5, 0.06],
  q: [0, 0, 0, 24],
  ...options,
});

/** Constelações com desenho de jogo: um controle, uma espada e uma coroa. P: raio, altura do meio, voltas e tamanho. */
const SKY = `
const vec2 S[27] = vec2[27](
  vec2(-0.62, 0.42), vec2(0.62, 0.42), vec2(0.98, 0.12), vec2(1.02, -0.52), vec2(0.72, -0.56), vec2(0.36, -0.16), vec2(-0.36, -0.16), vec2(-0.72, -0.56), vec2(-1.02, -0.52), vec2(-0.98, 0.12), vec2(-0.55, 0.12), vec2(0.42, 0.12), vec2(0.66, 0.12),
  vec2(0.0, 1.0), vec2(0.0, 0.3), vec2(0.0, -0.4), vec2(-0.45, -0.3), vec2(0.45, -0.3), vec2(0.0, -0.95),
  vec2(-0.8, -0.5), vec2(-0.95, 0.45), vec2(-0.4, 0.0), vec2(0.0, 0.7), vec2(0.4, 0.0), vec2(0.95, 0.45), vec2(0.8, -0.5), vec2(0.0, -0.5));
const ivec2 L[23] = ivec2[23](
  ivec2(0, 1), ivec2(1, 2), ivec2(2, 3), ivec2(3, 4), ivec2(4, 5), ivec2(5, 6), ivec2(6, 7), ivec2(7, 8), ivec2(8, 9), ivec2(9, 0),
  ivec2(13, 14), ivec2(14, 15), ivec2(16, 15), ivec2(15, 17), ivec2(15, 18),
  ivec2(19, 20), ivec2(20, 21), ivec2(21, 22), ivec2(22, 23), ivec2(23, 24), ivec2(24, 25), ivec2(25, 26), ivec2(26, 19));
vec3 star(int i) {
  float set_ = i < 13 ? -1.0 : i < 19 ? 0.0 : 1.0; vec2 p = S[i] * P.w * (set_ == 0.0 ? 0.9 : 1.0);
  p = spin(set_ * 0.22) * p;
  return vec3(set_ * P.x + p.x + sin(time * P.z + set_) * 0.03, P.y + p.y + (set_ == 0.0 ? 1.05 : 0.12) + 0.04 * sin(time * 0.7 + set_ * 2.0), -0.9 + abs(set_) * 0.35);
}`;
export const constellation = (colors: Colors): Layer[] => [
  {
    vertex: STRIP(`${SKY}
vec3 path(float u) { ivec2 l = L[gl_InstanceID]; return mix(star(l.x), star(l.y), clamp(u, 0.0, 1.0)); }
float wide(float u) { return 0.018; }`),
    fragment: `${HEAD}
void main() {
  if (w.z * side < 0.0) discard;
  float run = fract(time * 0.35 + dice.x), pulse = exp(-abs(uv.x - run) * 7.0);
  vec3 c = mix(mid, hot, 0.3 + pulse) * exp(-abs(uv.y) * 2.0) * (0.55 + pulse);
  color = vec4(min(c, vec3(1.0)), clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0));
}`,
    geometry: 'fita',
    count: 23,
    steps: 6,
    colors,
    p: [1.22, 2.35, 0.5, 0.5],
    q: [0, 0, 0, 6],
  },
  {
    vertex: `
out vec2 uv; out float lit_;
${SKY}
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; float k = float(gl_InstanceID);
  vec3 p = star(gl_InstanceID); p.xz = spin(-turn) * p.xz;
  lit_ = 0.75 + 0.25 * sin(time * 3.0 + k * 1.9); uv = c;
  gl_Position = p.z * side < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : project(p + vec3(c * 0.085 * (0.7 + 0.7 * hash(k)), 0.0));
}`,
    fragment: `
in vec2 uv; in float lit_; out vec4 color;
void main() {
  vec2 q = abs(uv); float star_ = max(0.0, 1.0 - (sqrt(q.x) + sqrt(q.y))), halo = pow(max(0.0, 1.0 - length(uv)), 3.0);
  vec3 c = (vec3(1.0) * smoothstep(0.0, 0.35, star_) + mix(mid, hot, 0.6) * halo) * lit_;
  color = vec4(min(c, vec3(1.0)), clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0));
}`,
    geometry: 'quadro',
    count: 27,
    colors,
    p: [1.22, 2.35, 0.5, 0.5],
  },
];

/** Brasões do site em roda, de frente para quem olha de fora. P: raio, altura do meio, voltas por segundo e tamanho. */
export const crests = object(
  'brasao',
  `void pose(float id) {
  float a = id / Q.x * TAU + time * P.z * TAU, sway = sin(time * 1.1 + id * 1.7);
  center = vec3(cos(a) * P.x, P.y + 0.42 * sin(a * 2.0 + time * 0.4) + 0.06 * sway, sin(a) * P.x);
  frame = ry(1.5708 - a) * rz(0.10 * sway) * rx(-0.12);
  scale = vec3(P.w * (0.86 + 0.28 * hash(id + 2.0)));
}`,
  `
  vec4 ink = texture(art, uv);
  float key = max(dot(m, LIGHT), 0.0), edge = smoothstep(0.056, 0.050, abs(near.z));
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), m); float sky = smoothstep(-0.3, 0.9, r.y);
  vec3 field = mix(dark * 0.5, mix(dark, mid, 0.42), ink.r), gold = mix(mid * 0.42, mix(mid, hot, 0.62), clamp(0.15 + 0.6 * key + 0.35 * sky, 0.0, 1.0));
  vec3 c = mix(field * (0.6 + 0.6 * key), gold, clamp(ink.g + edge, 0.0, 1.0));
  float sweep = exp(-pow((near.x + near.y * 0.6 - 1.2 + fract(time * 0.22 + id * 0.29) * 3.0) * 6.0, 2.0));
  c += (hot * 0.5 + 0.4) * sweep * 0.45 + mid * pow(1.0 - abs(m.z), 2.5) * 0.35;
  color = vec4(min(c, vec3(1.0)), 1.0);`,
  { p: [1.32, 1.85, 0.05, 0.5], q: [6], r: [], solid: true, art: 'escudo' },
);

/**
 * Fogos de artifício em profundidade: o rojão sobe, estoura, e cada faísca abre, cai e pisca até sumir. As três cores são três
 * fogos diferentes. P: alcance dos lados, altura do estouro, quantos por segundo e o tamanho de cada um.
 */
const SHELL = `
const float UP = 0.24;
out vec3 ink; out float age;
// Onde o fogo \`k\` estoura agora; \`age\` vai de 0 a 1 em cada volta.
vec3 heart(float k, out vec4 r) {
  float beat = time * P.z * (0.8 + 0.4 * hash(k + 1.0)) + hash(k * 3.7) * 9.0; age = fract(beat);
  r = hash4(k * 1.9 + floor(beat) * 2.17);
  float a = r.x * TAU, pick = floor(r.w * 2.99);
  ink = pick < 0.5 ? dark : pick < 1.5 ? mid : hot;
  return vec3(cos(a) * P.x * (0.62 + 0.5 * r.y), P.y * (0.82 + 0.34 * r.z), sin(a) * P.x * 0.55 - 0.5);
}`;
const SPARKS = 46;
export const fireworks = (colors: Colors, shells = 6, options: Tuning = {}): Layer[] => [
  {
    vertex: STRIP(`${SHELL}
vec3 path(float u) {
  float one = float(gl_InstanceID), i = mod(one, ${SPARKS.toFixed(1)}) + 0.5; vec4 r;
  vec3 c = heart(floor(one / ${SPARKS.toFixed(1)}), r);
  float t = (age - UP) / (1.0 - UP);
  glow = step(0.0, t) * smoothstep(1.0, 0.55, t);
  float f = acos(1.0 - 2.0 * i / ${SPARKS.toFixed(1)}), a = 10.166 * i + r.y * TAU;
  vec3 d = vec3(cos(a) * sin(f), cos(f), sin(a) * sin(f));
  // A metade de fora vai mais longe: o estouro tem miolo e casca.
  float far = P.w * (hash(i + 3.0) > 0.45 ? 1.0 : 0.62) * (0.85 + 0.3 * r.z);
  float at = max(t - (1.0 - u) * (0.10 + 0.24 * smoothstep(0.0, 0.35, t)), 0.0);
  age = t;
  return c + d * far * (1.0 - exp(-4.2 * at)) - vec3(0.0, 0.62 * at * at, 0.0);
}
float wide(float u) { return 0.030 * (0.25 + 0.75 * u) * (1.0 - 0.45 * max(age, 0.0)); }`),
    fragment: `${HEAD}in vec3 ink; in float age;
void main() {
  if (w.z * side < 0.0 || glow <= 0.0) discard;
  float v = abs(uv.y), line = exp(-v * 2.4) * (1.0 - v * v), head_ = smoothstep(0.80, 1.0, uv.x);
  float blink = mix(1.0, step(0.35, fract(dice.x * 7.0 + time * (3.0 + 4.0 * dice.y))), smoothstep(0.5, 0.75, age));
  vec3 c = mix(ink, vec3(1.0), 0.85 * smoothstep(0.24, 0.0, age) + 0.45 * head_) * (line * uv.x * 1.15 + head_ * exp(-v * 1.4) * 1.2) * glow * blink;
  color = vec4(min(c, vec3(1.0)), clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0));
}`,
    geometry: 'fita',
    count: shells * SPARKS,
    steps: 7,
    colors,
    p: [1.45, 3.0, 0.4, 0.72],
    q: [0, 0, 0, 7],
    ...options,
  },
  {
    // O rojão, do chão até o estouro.
    vertex: STRIP(`${SHELL}
vec3 path(float u) {
  vec4 r; vec3 c = heart(float(gl_InstanceID), r);
  float t = clamp(age / UP, 0.0, 1.0), at = max(1.0 - pow(1.0 - t, 2.0) - (1.0 - u) * 0.22, 0.0);
  glow = step(age, UP) * smoothstep(0.0, 0.1, t);
  return vec3(c.x * (0.72 + 0.28 * at), c.y * at, c.z * (0.72 + 0.28 * at)) + vec3(0.03 * sin(at * 18.0), 0.0, 0.0);
}
float wide(float u) { return 0.022 * u; }`),
    fragment: `${HEAD}in vec3 ink; in float age;
void main() {
  if (w.z * side < 0.0 || glow <= 0.0) discard;
  float line = exp(-abs(uv.y) * 2.4);
  vec3 c = mix(ink, vec3(1.0, 0.95, 0.8), 0.6) * line * uv.x * uv.x * glow * (0.92 + 0.08 * step(age, 1.0));
  color = vec4(min(c, vec3(1.0)), clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0));
}`,
    geometry: 'fita',
    count: shells,
    steps: 10,
    colors,
    p: [1.45, 3.0, 0.4, 0.72],
    ...options,
    q: [0, 0, 0, 10],
  },
];

/** Barras de imagem falhando, em neon. P: alcance, altura e quantas trocas por segundo. */
export const glitch = (colors: Colors, count = 16, options: Tuning = {}): Layer => ({
  vertex: `
out vec2 uv; flat out float k; out float on;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; float id = float(gl_InstanceID);
  float beat = floor(time * P.z * (0.6 + 0.8 * hash(id)) + hash(id + 2.0) * 9.0); vec4 r = hash4(id * 3.1 + beat * 1.7);
  vec3 p = vec3((r.x - 0.5) * 2.0 * P.x, P.y * (0.04 + 0.92 * r.y), r.z > 0.72 ? 0.8 : -0.8);
  on = step(0.42, hash(id * 5.0 + beat)); k = floor(r.w * 2.99); uv = c;
  gl_Position = p.z * side < 0.0 || on < 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : project(p + vec3(c * vec2(0.08 + 0.42 * r.w, 0.010 + 0.028 * hash(id + beat)), 0.0));
}`,
  fragment: `
in vec2 uv; flat in float k; in float on; out vec4 color;
void main() {
  vec3 c = k < 0.5 ? mid : k < 1.5 ? hot : vec3(1.0, 0.24, 0.62);
  color = vec4(c * (0.72 + 0.28 * step(0.5, fract(uv.x * 5.0 + time))), 0.9);
}`,
  geometry: 'quadro',
  count,
  colors,
  p: [1.35, 3.5, 7],
  ...options,
});
