import type { Tuning } from './campo';
import { ORBIT } from './fitas';
import type { Mesh } from './malhas';
import type { Colors, Layer } from './motor';
import type { Art } from './tintas';

/** Uma peça em 3D por cópia. `pose(id)` põe cada uma no lugar: `center`, `frame` e `scale`; `bend`, se a peça se dobra. */
const OBJECT = (pose: string) => `
layout(location = 0) in vec3 pos; layout(location = 1) in vec3 nor; layout(location = 2) in vec2 tex;
out vec3 n, w, near, reach; out vec2 uv; flat out float id; out float glow;
mat3 rx(float a) { float c = cos(a), s = sin(a); return mat3(1, 0, 0, 0, c, s, 0, -s, c); }
mat3 ry(float a) { float c = cos(a), s = sin(a); return mat3(c, 0, -s, 0, 1, 0, s, 0, c); }
mat3 rz(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0, -s, c, 0, 0, 0, 1); }
vec3 center = vec3(0.0), form = vec3(0.0); mat3 frame = mat3(1.0); vec3 scale = vec3(1.0);
${pose}
void main() {
  id = float(gl_InstanceID); glow = 1.0; form = pos;
  pose(id);
  reach = frame * (form * scale);
  vec3 p = center + reach;
  n = frame * (nor / scale);
  p.xz = spin(-turn) * p.xz; n.xz = spin(-turn) * n.xz;
  w = p; uv = tex; near = pos;
  gl_Position = project(p);
}`;
const FACE = `in vec3 n, w, near, reach; in vec2 uv; flat in float id; in float glow; out vec4 color;
const vec3 LIGHT = normalize(vec3(-0.42, 0.72, 0.62));
`;
const CUT = 'if (w.z * side < 0.0) discard;';

export const object =
  (
    mesh: Mesh,
    pose: string,
    fragment: string,
    base: Required<Omit<Tuning, 'only'>> & { solid?: boolean; art?: Art },
  ) =>
  (colors: Colors, count: number, options: Tuning = {}): Layer => ({
    vertex: OBJECT(pose),
    fragment: `${FACE}void main() {\n  ${CUT}\n  vec3 m = normalize(n);\n${fragment}\n}`,
    geometry: mesh,
    count,
    colors,
    ...base,
    ...options,
  });

/** Latão torneado: o brilho corre em leque pela face, como em metal polido em círculo, e os sulcos acendem. */
const BRASS = `
  float up = m.y * 0.5 + 0.5, key = max(dot(m, LIGHT), 0.0);
  float r = length(near.xy), turn_ = LYING ? atan(reach.z, reach.x) : atan(reach.y, reach.x);
  float cap = LYING ? smoothstep(0.8, 0.95, m.y) : smoothstep(0.8, 0.95, m.z);
  float fan = pow(abs(cos(turn_ - 0.95)), 7.0) + 0.55 * pow(abs(cos(turn_ - 2.45)), 12.0);
  float brush = texture(noises, vec2(r * 2.3, 0.2)).r - 0.5, worn = texture(noises, near.xy * 0.4 + id * 0.17).r;
  vec3 c = mix(dark * 0.3, dark, smoothstep(0.0, 0.6, up)) + mid * key * 0.55;
  c = mix(c, mix(dark * 0.62, mid, clamp(0.25 + fan * 0.75 + brush * 0.5 + (worn - 0.5) * 0.4, 0.0, 1.0)), cap);
  c += hot * fan * fan * 0.42 * cap;
  float groove = smoothstep(0.012, 0.004, abs(r - RIM)) + smoothstep(0.012, 0.004, abs(r - HUB));
  c = mix(c, hot, groove * cap * 0.9);
  c *= mix(0.6, 1.0, smoothstep(-1.5, 0.3, w.z));
  color = vec4(min(c, vec3(1.0)), 1.0);`;
const brass = (rim: number, hub: number, lying = false) =>
  BRASS.replaceAll('RIM', rim.toFixed(3))
    .replaceAll('HUB', hub.toFixed(3))
    .replaceAll('LYING', String(lying));
const STILL = { p: [], q: [], r: [], solid: true };
/** Onde fica o relógio, atrás da cabeça, e quanto anda por segundo. */
const DIAL = '0.0, 2.02';
const TURN = '0.16';
/** Uma roda encostada na grande: o dente de uma entra no vão da outra. */
const meshed = (teeth: number, radius: number, angle: string, z: string) => `
  float a = ${angle}, far = 1.4 + ${(radius * 0.955).toFixed(4)};
  center = vec3(vec2(${DIAL}) + vec2(cos(a), sin(a)) * far, ${z}); scale = vec3(${radius.toFixed(4)});
  frame = rz(-time * ${TURN} * 40.0 / ${teeth.toFixed(1)} + a * (1.0 + 40.0 / ${teeth.toFixed(1)}) + 3.1416 / ${teeth.toFixed(1)} + 3.1416);`;
/** Uma coroa deitada em volta dos pés, com três rodas pequenas encostadas. */
export const crown = (colors: Colors): Layer[] => [
  object(
    'roda',
    `void pose(float id) { center = vec3(0.0, 0.05, 0.0); scale = vec3(1.36, 1.36, 1.7); frame = rx(-1.5708) * rz(time * 0.24); }`,
    `if (length(near.xy) < 0.8) discard;${brass(0.89, 0.1, true)}`,
    STILL,
  )(colors, 1),
  object(
    'pinhao',
    `void pose(float id) {
  float a = id * TAU / 3.0 + 0.62, far = 1.36 + 0.25;
  center = vec3(cos(a) * far, 0.06, -sin(a) * far); scale = vec3(0.27);
  frame = rx(-1.5708) * rz(-time * 0.24 * 40.0 / 12.0 + a * (1.0 + 40.0 / 12.0) + 3.1416 / 12.0 + 3.1416);
}`,
    brass(0.6, 0.24, true),
    STILL,
  )(colors, 3),
];
/** O mecanismo do relógio: a roda grande atrás do mostrador e as que ela move. */
export const clockwork = (colors: Colors): Layer[] => [
  object(
    'roda',
    `void pose(float id) { center = vec3(${DIAL}, -1.05); scale = vec3(1.4); frame = rz(time * ${TURN}); }`,
    brass(0.89, 0.1),
    STILL,
  )(colors, 1),
  object(
    'engrenagem',
    `void pose(float id) {${meshed(24, 0.84, 'id < 0.5 ? 2.62 : -0.36', '-1.12')}\n}`,
    brass(0.79, 0.16),
    STILL,
  )(colors, 2),
  object(
    'pinhao',
    `void pose(float id) {${meshed(12, 0.42, 'id < 0.5 ? 0.62 : 3.75', '-0.98')}\n}`,
    brass(0.6, 0.24),
    STILL,
  )(colors, 2),
];
/** Os ponteiros, na hora do aparelho: a hora inteira vai em Q.x. */
export const hands = (colors: Colors): Layer => ({
  vertex: OBJECT(`void pose(float id) {
  float a = id < 0.5 ? Q.x / 12.0 : id < 1.5 ? Q.x : Q.x * 60.0;
  float long_ = id < 0.5 ? 0.78 : id < 1.5 ? 1.06 : 1.12, thin = id < 0.5 ? 0.075 : id < 1.5 ? 0.05 : 0.014;
  // Afina na ponta.
  form = pos + vec3(0.0, 0.44, 0.0); form.x *= form.y > 0.5 ? 0.25 : 1.0;
  center = vec3(${DIAL}, -0.88 + 0.02 * id); scale = vec3(thin, long_, 0.02); frame = rz(-a * TAU);
}`),
  fragment: `${FACE}void main() {\n  ${CUT}\n  color = vec4(mix(hot, vec3(1.0), 0.45), 1.0);\n}`,
  geometry: 'cubo',
  count: 3,
  colors,
  solid: true,
  clock: true,
});

/** Lâminas de luz em leque, atrás dos ombros. P: raio de onde saem, tamanho, abertura e altura do meio. */
export const blades = object(
  'lamina',
  `void pose(float id) {
  float all = Q.x, k = all > 1.0 ? id / (all - 1.0) * 2.0 - 1.0 : 0.0, a = k * P.z;
  float bob = sin(time * 1.3 + id * 1.7) * 0.05, back = -0.62 - 0.08 * abs(k);
  center = vec3(sin(a) * (P.x + bob), P.w + cos(a) * (P.x + bob) * 0.92, back);
  scale = vec3(1.25, 1.0, 1.25) * P.y * (1.0 - 0.10 * abs(k) - 0.16 * mod(id, 2.0));
  // O punho fica para dentro e a ponta, para fora.
  form = pos; form.y = 1.34 - pos.y; form.x = -pos.x;
  frame = rz(-a) * ry(sin(time * 0.7 + id) * 0.25);
  glow = fract(time * 0.32 - abs(k) * 0.3);
}`,
  `
  bool hilt = uv.y > 1.05;
  float edge = hilt ? 0.35 : smoothstep(0.55, 1.0, uv.x), spine = smoothstep(0.12, 0.0, uv.x), rim = pow(1.0 - abs(m.z), 1.5);
  float sweep = exp(-pow((near.y - 1.4 + glow * 2.6) * 5.0, 2.0));
  float etch = hilt ? 0.0 : smoothstep(0.62, 0.7, texture(noises, vec2(uv.x * 0.2 + id * 0.3, near.y * 1.4)).b) * smoothstep(0.6, 0.3, uv.x);
  vec3 c = mix(dark, mid, 0.25 + 0.5 * max(dot(m, LIGHT), 0.0)) + mid * rim * 0.4;
  c = mix(c, hot, clamp(edge * 0.75 + spine * 0.35 + etch * 0.4, 0.0, 1.0)) + vec3(1.0) * sweep * 0.55 + hot * pow(edge, 5.0) * 0.4;
  float alpha = clamp(0.58 + edge * 0.35 + sweep * 0.4 + (hilt ? 0.3 : 0.0), 0.0, 0.97);
  color = vec4(min(c, vec3(1.0)) * alpha, alpha);`,
  { p: [0.62, 1.5, 1.62, 1.72], q: [9], r: [], solid: true },
);

/** Cristais que nascem do chão em volta. P: raio, tamanho e quanto tomba para fora. */
export const crystals = object(
  'cristal',
  `void pose(float id) {
  vec4 s = hash4(id * 1.9 + seed);
  float a = (id + 0.55 * s.x) / Q.x * TAU, far = P.x * (0.86 + 0.3 * s.y);
  float tall = P.y * (0.35 + 0.95 * s.z * s.z) * (0.94 + 0.06 * sin(time * 1.1 + id * 2.0));
  center = vec3(cos(a) * far, -0.04, sin(a) * far);
  scale = vec3(tall * (0.62 + 0.3 * s.w), tall, tall * (0.62 + 0.3 * s.w));
  frame = ry(-a) * rz(-P.z * (0.4 + 0.8 * s.w)) * ry(s.y * 9.0);
  glow = s.x;
}`,
  `
  float key = max(dot(m, LIGHT), 0.0), rim = pow(1.0 - abs(m.z), 1.6), high = clamp(near.y, 0.0, 1.0);
  float vein = texture(noises, vec2(near.x + near.z, near.y * 0.6) * 0.8 + id * 0.31).b;
  float shine = pow(max(dot(reflect(vec3(0.0, 0.0, -1.0), m), LIGHT), 0.0), 14.0);
  vec3 c = mix(dark, mid, 0.2 + key * 0.7 + high * 0.25);
  c = mix(c, hot, rim * 0.6 + smoothstep(0.72, 0.9, vein) * 0.35) + vec3(1.0) * shine * 0.85;
  float beam = smoothstep(0.35, 0.0, abs(fract(time * 0.18 + glow) * 1.6 - 0.3 - high)) * 0.35;
  c += hot * beam;
  float alpha = clamp(0.76 + rim * 0.22, 0.0, 1.0);
  color = vec4(min(c, vec3(1.0)) * alpha, alpha);`,
  { p: [1.08, 0.95, 0.42], q: [17], r: [], solid: true },
);

/** Peixes de luz em cardume. P: raio, altura, voltas por segundo e tamanho. */
export const shoal = object(
  'peixe',
  `${ORBIT}
void pose(float id) {
  center = orbit(id, time);
  vec3 way = normalize(orbit(id, time + 0.06) - center), up = vec3(0.0, 1.0, 0.0), z = normalize(cross(way, up));
  frame = mat3(way, cross(z, way), z);
  float size = P.w * (0.7 + 0.6 * hash(id + 4.0));
  form.z += sin(pos.x * 5.5 - time * 11.0 + id * 2.0) * 0.16 * (0.5 - pos.x);
  scale = vec3(size); glow = hash(id + 9.0);
}`,
  `
  float key = max(dot(m, LIGHT), 0.0), rim = pow(1.0 - abs(m.z), 1.8);
  float eye = smoothstep(0.034, 0.024, length((near.xy - vec2(0.36, 0.035))));
  float scales_ = smoothstep(0.35, 0.5, fract(near.x * 11.0 + abs(near.y) * 5.0)) * step(-0.28, near.x) * step(near.x, 0.26);
  vec3 c = mix(dark, mid, 0.35 + key * 0.6 + near.y * 0.8) + hot * rim * 0.75 + hot * scales_ * 0.12;
  c = mix(c, hot, smoothstep(-0.3, -0.5, near.x) * 0.6);
  c = mix(c, vec3(0.02, 0.05, 0.1), eye);
  color = vec4(min(c, vec3(1.0)), 1.0) * 0.94;`,
  { p: [1.22, 2.7, 0.11, 0.36], q: [0, 0.1, 9], r: [], solid: true },
);

/** Blocos que sobem e se desfazem, como numa tela de jogo antigo. P: raio, altura, quanto duram e tamanho. */
export const voxels = object(
  'cubo',
  `void pose(float id) {
  float lasts = P.z * (0.7 + 0.6 * hash(id)), beat = time / lasts + hash(id + 5.0) * 7.0, t = fract(beat);
  vec4 r = hash4(id * 1.3 + floor(beat) * 1.71);
  float a = r.x * TAU, far = P.x * sqrt(0.2 + 0.8 * r.y);
  // Anda aos saltos, de casa em casa.
  float step_ = P.w * 1.15;
  center = vec3(cos(a) * far, t * P.y * (0.55 + 0.6 * r.z), sin(a) * far);
  center = floor(center / step_ + 0.5) * step_;
  float size = P.w * (0.5 + 0.7 * r.w) * smoothstep(0.0, 0.1, t) * smoothstep(1.0, 0.55, t);
  scale = vec3(max(size, 0.0001)); glow = floor(r.w * 2.99);
}`,
  `
  vec3 base = glow < 0.5 ? dark : glow < 1.5 ? mid : hot;
  float face = m.y > 0.6 ? 1.12 : abs(m.x) > 0.6 ? 0.66 : 0.88;
  vec2 e = abs(uv - 0.5); float edge = smoothstep(0.36, 0.40, max(e.x, e.y));
  vec3 c = base * face + vec3(1.0) * edge * 0.22;
  color = vec4(min(c, vec3(1.0)), 1.0);`,
  { p: [1.15, 3.5, 2.6, 0.11], q: [], r: [], solid: true },
);

/** Dados de vinte lados, girando em volta. P: raio, altura, voltas por segundo e tamanho. */
export const dice = object(
  'dado',
  `${ORBIT}
void pose(float id) {
  center = orbit(id, time);
  float t = time * (0.8 + 0.5 * hash(id + 2.0)) + id * 3.0;
  frame = ry(t) * rx(t * 0.8 + id) * rz(t * 0.37);
  scale = vec3(P.w * (0.8 + 0.45 * hash(id + 6.0)));
}`,
  `
  float key = max(dot(m, LIGHT), 0.0), rim = pow(1.0 - abs(m.z), 2.0);
  float shine = pow(max(dot(reflect(vec3(0.0, 0.0, -1.0), m), LIGHT), 0.0), 22.0);
  float mark = texture(art, uv).a;
  float swirl = texture(noises, near.xy * 0.45 + near.z * 0.3 + id * 0.21).r;
  vec3 c = mix(dark * 0.5, mid, 0.18 + key * 0.62 + (swirl - 0.5) * 0.7) + mid * rim * 0.45 + vec3(1.0) * shine * 0.6;
  c = mix(c, hot, mark * 0.95) + hot * mark * 0.25;
  color = vec4(min(c, vec3(1.0)), 1.0);`,
  { p: [1.18, 2.8, 0.075, 0.25], q: [0, 0.07, 6], r: [], solid: true, art: 'numeros' },
);

/** Cartas em roda, uma atrás da outra. P: raio, altura do meio, voltas por segundo e tamanho. */
export const cards = object(
  'carta',
  `void pose(float id) {
  float a = id / Q.x * TAU + time * P.z * TAU;
  center = vec3(cos(a) * P.x, P.y + 0.34 * sin(a * 2.0 + time * 0.5) + 0.05 * sin(time * 1.6 + id), sin(a) * P.x);
  // De tempos em tempos uma delas vira.
  float flip = smoothstep(0.0, 0.5, fract(time * 0.12 + id * 0.37)) * TAU;
  frame = ry(1.5708 - a) * rz(-0.16) * ry(flip);
  scale = vec3(P.w); glow = mod(id, 3.0);
}`,
  `
  vec4 ink = texture(art, uv);
  float key = 0.62 + 0.38 * max(dot(m, LIGHT), 0.0), rim = pow(1.0 - abs(m.z), 3.0);
  vec3 c = mix(dark, mid, ink.r) ; c = mix(c, hot, ink.g); c = mix(c, vec3(1.0, 0.98, 0.92), ink.b);
  float sweep = exp(-pow((near.x + near.y * 0.7 - 1.4 + fract(time * 0.25 + id * 0.17) * 3.2) * 6.0, 2.0));
  c = c * key + hot * rim * 0.4 + vec3(1.0) * sweep * 0.35;
  color = vec4(min(c, vec3(1.0)), 1.0);`,
  { p: [1.25, 1.75, 0.07, 0.74], q: [9], r: [], solid: true, art: 'carta' },
);

/** Aviões de papel com o bico para onde vão. P: raio, altura, voltas por segundo e tamanho. */
export const planes = object(
  'aviao',
  `${ORBIT}
void pose(float id) {
  center = orbit(id, time);
  vec3 way = normalize(orbit(id, time + 0.06) - center), next = normalize(orbit(id, time + 0.3) - orbit(id, time + 0.24));
  vec3 up = normalize(vec3(0.0, 1.0, 0.0) + (next - way) * 1.4), z = normalize(cross(way, up));
  frame = mat3(way, cross(z, way), z);
  scale = vec3(P.w * (0.8 + 0.4 * hash(id + 3.0))); glow = mod(id, 3.0);
}`,
  `
  vec3 base = glow < 0.5 ? hot : glow < 1.5 ? mid : mix(mid, vec3(1.0), 0.7);
  if (!gl_FrontFacing) m = -m;
  float key = 0.58 + 0.42 * clamp(dot(m, LIGHT) + 0.25, 0.0, 1.0);
  color = vec4(base * key * (uv.x > 0.5 ? 0.82 : 1.0), 1.0);`,
  { p: [1.2, 2.9, 0.09, 0.36], q: [0, 0.16, 5], r: [], solid: true },
);

/** Pedras escuras que flutuam. P: raio, altura, voltas por segundo e tamanho. */
export const rocks = object(
  'cristal',
  `${ORBIT}
void pose(float id) {
  center = orbit(id, time);
  float t = time * 0.4 * (hash(id) - 0.5) * 2.0 + id * 2.0;
  frame = ry(t) * rx(t * 0.7 + id);
  form = (pos - vec3(0.0, 0.45, 0.0)) * vec3(2.2, 0.8, 1.7);
  scale = vec3(P.w * (0.5 + 0.9 * hash(id + 4.0)));
}`,
  `
  float key = max(dot(m, LIGHT), 0.0), back = pow(1.0 - abs(m.z), 1.5);
  float grain = texture(noises, near.xy * 0.9 + id * 0.3).r;
  vec3 c = dark * (0.35 + 0.65 * key) * (0.7 + 0.6 * grain) + mid * back * 0.55 + hot * back * back * back * 0.5;
  color = vec4(min(c, vec3(1.0)), 1.0);`,
  { p: [1.35, 3.0, 0.03, 0.2], q: [0, 0.08, 9], r: [], solid: true },
);
