/**
 * Efeitos contínuos (ADR-119): fogo, sombra, raio, energia, água, vento e símbolo, desenhados por um shader.
 * Uma tela 3D só, fora da página, desenha todos e carimba em cada canvas: o navegador limita quantas podem
 * existir, e assim não importa quantos efeitos há na tela.
 */
export type FlowKind =
  'fogo' | 'sombra' | 'raio' | 'energia' | 'agua' | 'vento' | 'nevoa' | 'simbolo';

export interface Flow {
  kind: FlowKind;
  /** Do mais escuro ao mais quente, em `#rrggbb`. */
  colors: readonly [string, string, string];
  /** Atrás do personagem, alto; na frente, só o que passa pelos pés e em volta. */
  behind: boolean;
  /** 1 = o normal. */
  power?: number;
}

const ORDER: readonly FlowKind[] = [
  'fogo',
  'sombra',
  'raio',
  'energia',
  'agua',
  'vento',
  'nevoa',
  'simbolo',
];

const VERTEX = 'attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }';

// x vai de -1 a 1 na altura da pessoa; y, de 0 no chão a 1 acima da cabeça.
const FRAGMENT = `
precision highp float;
uniform vec2 size; uniform float time, front, power; uniform int kind; uniform vec3 dark, mid, hot;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
  return v;
}
vec4 over(vec4 top, vec4 low) { return top + low * (1.0 - top.a); }
vec4 paint(vec3 c, float a) { a = clamp(a, 0.0, 1.0); return vec4(c * a, a); }

// Línguas que sobem: a forma vem do ruído esticado, e as cores entram em faixas, como no desenho.
vec4 tongues(vec2 p, float speed, float lean, float tall, float sharp) {
  float side = abs(p.x);
  float t = time * speed;
  vec2 q = vec2(p.x * 3.4 + sin(p.y * 5.0 - t * 1.4) * 0.16 + lean * p.y, p.y * 1.55 - t);
  q += (vec2(fbm(q * 1.4 + 7.0), fbm(q * 1.4 + 19.0)) - 0.5) * 0.9;
  float n = fbm(q * vec2(1.35, 1.0)) * 0.62 + noise(q * vec2(4.6, 1.7) + 3.0) * 0.38;
  float reach = tall * (1.0 - 0.62 * smoothstep(0.25, 0.98, side));
  if (front > 0.5) reach = 0.30 * tall * (0.35 + 0.9 * smoothstep(0.08, 0.6, side)) * (1.0 - smoothstep(0.72, 1.0, side));
  float body = 1.0 - p.y / max(reach, 0.02);
  float heat = (n - 0.5) * (1.5 + sharp) + body * 0.95 - smoothstep(0.62, 1.0, side) * 0.8;
  heat *= smoothstep(-0.02, 0.05, p.y);
  float edge = 0.045;
  vec4 c = paint(dark, smoothstep(0.10, 0.10 + edge * 2.0, heat) * 0.72);
  c = over(paint(mid, smoothstep(0.30, 0.30 + edge, heat) * 0.92), c);
  c = over(paint(hot, smoothstep(0.54, 0.54 + edge, heat)), c);
  c = over(paint(mix(hot, vec3(1.0), 0.75), smoothstep(0.80, 0.80 + edge, heat)), c);
  // Pontas soltas: labaredas que se desprendem e sobem.
  vec2 g = vec2(p.x * 7.0 + sin(p.y * 6.0 + t) * 0.35, p.y * 5.0 - t * 2.1);
  vec2 cell = floor(g), in_ = fract(g) - 0.5;
  float seed = hash(cell);
  in_ += (vec2(hash(cell + 3.1), hash(cell + 8.7)) - 0.5) * 0.55;
  float flake = length(in_ * vec2(1.6 + sin(in_.y * 9.0 + time * 6.0) * 0.5, 0.75));
  float far = smoothstep(reach * 0.45, reach * 0.8, p.y) * (1.0 - smoothstep(0.86, 1.02, p.y)) * (1.0 - smoothstep(0.7, 1.0, side));
  float lit = step(0.80, seed) * far;
  float r = 0.17 * (1.0 - p.y * 0.55) * (0.6 + seed * 0.5);
  c = over(paint(mix(mid, hot, step(0.9, seed)), smoothstep(r, r - 0.05, flake) * lit), c);
  return c;
}

// Raio: uma linha quebrada, com ramos, que acende e some.
float bolt(vec2 p, float seed, float wide, out float glow) {
  float y = p.y * 6.0;
  float x = 0.0, a = 0.26;
  for (int i = 0; i < 4; i++) {
    float cell = floor(y), f = fract(y);
    x += a * (mix(hash(vec2(cell, seed + float(i))), hash(vec2(cell + 1.0, seed + float(i))), f) - 0.5);
    y *= 2.1; a *= 0.52;
  }
  float d = abs(p.x - x);
  glow = 0.012 / (d + 0.018);
  return smoothstep(wide, wide * 0.25, d);
}
vec4 lightning(vec2 p) {
  vec4 c = vec4(0.0);
  for (int i = 0; i < 5; i++) {
    float k = float(i);
    float beat = time * (1.5 + hash(vec2(k, 2.0)) * 1.3) + k * 3.7;
    float turn = floor(beat), age = fract(beat);
    float s = hash(vec2(turn, k));
    if (s < (front > 0.5 ? 0.55 : 0.18)) continue;
    float flash = pow(1.0 - age, 1.2) * (0.65 + 0.35 * step(0.5, fract(age * 9.0)));
    float place = (hash(vec2(turn, k + 9.0)) - 0.5) * 1.35;
    vec2 q = vec2(p.x - place * (0.5 + p.y * 0.6), p.y);
    float lean = (hash(vec2(k, turn)) - 0.5) * 1.1;
    q.x -= lean * (p.y - 0.5);
    float low = front > 0.5 ? hash(vec2(turn, 4.0)) * 0.55 : 0.0, high = front > 0.5 ? low + 0.42 : 1.05;
    float span = smoothstep(low - 0.02, low + 0.05, p.y) * (1.0 - smoothstep(high - 0.12, high, p.y));
    float g, line = bolt(q, turn + k * 13.0, 0.022 * (1.2 - age * 0.5), g);
    float g2, fork = bolt(vec2((q.x - (p.y - 0.55) * (s - 0.65) * 2.4), p.y + 0.31), turn + k * 29.0, 0.009, g2);
    float half_ = smoothstep(0.62, 0.42, p.y);
    float near = 1.0 - smoothstep(0.78, 1.0, abs(p.x));
    c = over(paint(mid, (g * 0.55 + g2 * 0.25 * half_) * flash * span * near * 0.8), c);
    c = over(paint(hot, (line + fork * half_ * 0.9) * flash * span * near), c);
    c = over(paint(vec3(1.0), smoothstep(0.55, 1.0, line) * flash * span * near), c);
  }
  // O chão carregado.
  float ring = abs(length(vec2(p.x, (p.y - 0.045) * 4.4)) - 0.56 - 0.05 * noise(vec2(atan(p.y - 0.045, p.x) * 6.0, time * 9.0)));
  c = over(paint(mix(mid, hot, 0.6), smoothstep(0.035, 0.0, ring) * (0.35 + 0.65 * noise(vec2(p.x * 14.0, time * 12.0))) * (front > 0.5 ? step(p.y, 0.045) : step(0.045, p.y))), c);
  return c;
}

// Sombra: tentáculos escuros com a borda acesa, que sobem e se enrolam.
vec4 shade(vec2 p) {
  float t = time * 0.42, side = abs(p.x);
  vec4 c = vec4(0.0);
  float fog = fbm(vec2(p.x * 2.2 + 4.0, p.y * 2.0 - t * 1.2) + fbm(p * 3.0 - t) * 0.8);
  float shape = 1.0 - smoothstep(0.2, 0.95, length(vec2(p.x * 0.95, (p.y - 0.42) * 1.25)));
  if (front > 0.5) shape = (1.0 - smoothstep(0.02, 0.24, p.y)) * smoothstep(0.98, 0.6, side);
  c = paint(dark * 0.55, smoothstep(0.30, 0.66, fog * 0.75 + shape * 0.45) * shape * 0.95);
  c = over(paint(mid, smoothstep(0.40, 0.74, fog) * shape * (front > 0.5 ? 0.35 : 0.62)), c);
  c = over(paint(dark * 0.3, smoothstep(0.52, 0.60, fbm(vec2(p.x * 3.6 + 9.0, p.y * 2.4 - t * 2.2) + fog)) * shape * 0.85), c);
  for (int i = 0; i < 10; i++) {
    float k = float(i), s = hash(vec2(k, 5.0));
    float way = mod(k, 2.0) * 2.0 - 1.0;
    float grow = 0.55 + 0.45 * sin(time * (0.35 + s * 0.4) + k * 1.9);
    float tall = (front > 0.5 ? 0.24 : 1.0) * (0.55 + s * 0.5) * (0.75 + 0.25 * grow);
    float v = p.y / tall;
    if (v > 1.0 || v < 0.0) continue;
    float curl = way * (0.10 + s * 0.38 + v * v * (0.16 + 0.42 * grow * s)) + 0.15 * v * sin(v * 7.5 - time * (1.1 + s) + k * 2.0);
    float d = abs(p.x - curl);
    float wide = (front > 0.5 ? 0.06 : 0.115) * pow(1.0 - v, 0.8) * (0.7 + 0.6 * s) * smoothstep(0.0, 0.12, v + 0.03);
    wide *= 0.8 + 0.4 * noise(vec2(v * 9.0 - time * 1.6, k * 7.0));
    c = over(paint(hot, smoothstep(wide * 1.7 + 0.012, wide * 0.95, d) * 0.55 * (1.0 - v)), c);
    c = over(paint(mid, smoothstep(wide * 1.22 + 0.004, wide * 1.02, d) * 0.95), c);
    c = over(paint(dark * 0.35, smoothstep(wide, wide * 0.72, d)), c);
  }
  // Lascas que se soltam.
  vec2 g = vec2(p.x * 8.0, p.y * 6.0 - time * 0.9), cell = floor(g), in_ = fract(g) - 0.5;
  float s = hash(cell + 2.0);
  in_ += (vec2(s, hash(cell + 5.0)) - 0.5) * 0.5;
  float a = s * 6.28 + time * (s - 0.5) * 2.0; in_ = mat2(cos(a), -sin(a), sin(a), cos(a)) * in_;
  float chip = max(abs(in_.x) * 2.3 + in_.y * 0.7, abs(in_.y));
  float air = smoothstep(0.05, 0.2, p.y) * (1.0 - smoothstep(0.7, 1.0, p.y)) * (1.0 - smoothstep(0.6, 0.98, side));
  if (front < 0.5) {
    c = over(paint(mid, smoothstep(0.17, 0.12, chip) * step(0.82, s) * air), c);
    c = over(paint(dark * 0.4, smoothstep(0.12, 0.09, chip) * step(0.82, s) * air), c);
  }
  return c;
}

// Fitas que dão a volta no corpo: água com espuma, ou vento em riscos finos.
vec4 ribbon(vec2 p, bool water) {
  vec4 c = vec4(0.0);
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float base = 0.13 + k * 0.29;
    float wide = 0.60 - k * 0.07 + 0.03 * sin(time * 0.9 + k * 2.0);
    float turn = time * (water ? 1.25 : 1.9) * (1.0 - k * 0.12) + k * 2.1;
    float u = p.x / wide;
    if (abs(u) > 1.0) continue;
    float deep = sqrt(1.0 - u * u);              // 1 no meio, 0 nas beiras: é a volta vista de frente
    float ang = front > 0.5 ? acos(u) : -acos(u);
    float y = base + (front > 0.5 ? -1.0 : 1.0) * deep * 0.085 + 0.075 * u + 0.022 * sin(ang * 3.0 + turn * 2.0);
    float run = fract((ang + turn) / 6.2832);     // a cauda da fita
    float tail = smoothstep(0.0, 0.62, run) * (1.0 - smoothstep(0.93, 1.0, run));
    float thick = (water ? 0.052 : 0.018) * tail * (0.75 + 0.35 * noise(vec2(ang * 4.0 + turn * 3.0, k)));
    float d = (p.y - y) / max(thick, 0.001);
    if (water) {
      float wave = d + 0.35 * sin(ang * 9.0 + turn * 7.0) * tail;
      float in_ = smoothstep(1.0, 0.86, abs(wave)) * step(0.02, tail);
      c = over(paint(mix(dark, mid, smoothstep(-1.0, 0.5, d)), in_ * 0.88), c);
      c = over(paint(hot, in_ * smoothstep(0.40, 0.52, sin(d * 5.0 + ang * 7.0 + turn * 5.0) * 0.5 + 0.5 * noise(vec2(ang * 14.0 + turn * 9.0, d))) * 0.55), c);
      c = over(paint(vec3(1.0), in_ * smoothstep(0.55, 0.8, wave + 0.35 * noise(vec2(ang * 18.0 + turn * 12.0, 1.0)))), c);
      vec2 g = vec2(ang * 9.0 + turn * 6.0, (p.y - y) * 20.0); vec2 cell = floor(g);
      float drop = length(fract(g) - 0.5 + (hash(cell) - 0.5) * 0.4);
      c = over(paint(mix(hot, vec3(1.0), 0.5), step(0.84, hash(cell + 1.7)) * smoothstep(0.20, 0.13, drop) * tail * smoothstep(3.4, 1.0, abs(d))), c);
    } else {
      for (int j = 0; j < 3; j++) {
        float off = (float(j) - 1.0) * 0.026;
        float line = smoothstep(0.0055, 0.0012, abs(p.y - y - off - 0.01 * sin(ang * 5.0 + turn + float(j) * 2.0)));
        c = over(paint(mix(mid, hot, float(j) * 0.5), line * tail * (0.9 - 0.25 * abs(float(j) - 1.0))), c);
      }
      c = over(paint(mid, smoothstep(2.6, 0.0, abs(d)) * tail * 0.13), c);
    }
  }
  return c;
}

vec4 haze(vec2 p) {
  float side = abs(p.x), t = time * 0.22;
  float n = fbm(vec2(p.x * 2.0 - t, p.y * 3.2) + fbm(p * 2.4 + t * 1.6) * 1.1);
  float low = front > 0.5 ? 1.0 - smoothstep(0.0, 0.26, p.y) : 1.0 - smoothstep(0.05, 0.85, p.y);
  float a = smoothstep(0.32, 0.78, n * 0.8 + low * 0.35) * low * (1.0 - smoothstep(0.55, 1.0, side));
  return over(paint(hot, smoothstep(0.62, 0.86, n) * a * 0.5), paint(mix(dark, mid, n), a * 0.8));
}

// Círculo no chão, em perspectiva, com anéis e traços que giram.
vec4 sigil(vec2 p) {
  vec2 q = vec2(p.x, (p.y - 0.05) * 4.4);
  if (front > 0.5 ? q.y > 0.0 : q.y < 0.0) return vec4(0.0);
  float r = length(q), a = atan(q.y, q.x);
  float w = 0.012;
  float line = smoothstep(w, 0.0, abs(r - 0.86)) + smoothstep(w * 0.7, 0.0, abs(r - 0.80)) + smoothstep(w, 0.0, abs(r - 0.52));
  float a1 = a + time * 0.35, a2 = a - time * 0.5;
  line += step(0.80, r) * step(r, 0.86) * step(0.5, fract(a1 * 24.0 / 6.2832)) * 0.6;
  float mark = abs(fract(a2 * 8.0 / 6.2832) - 0.5);
  line += step(0.56, r) * step(r, 0.76) * smoothstep(0.06, 0.03, mark - (r - 0.56) * 0.35 * step(0.5, fract(r * 12.0))) * 0.9;
  float beat = 0.7 + 0.3 * sin(time * 2.0);
  vec4 c = paint(mid, (0.10 / (abs(r - 0.83) + 0.14)) * 0.55 * (1.0 - smoothstep(0.9, 1.1, r)) * beat);
  return over(paint(hot, clamp(line, 0.0, 1.0) * beat), c);
}

void main() {
  vec2 uv = gl_FragCoord.xy / size;
  vec2 p = vec2((uv.x * 2.0 - 1.0), uv.y * 1.06 - 0.02);
  vec4 c;
  if (kind == 0) c = tongues(p, 1.15, 0.0, 0.92, 0.0);
  else if (kind == 1) c = shade(p);
  else if (kind == 2) c = lightning(p);
  else if (kind == 3) c = tongues(vec2(p.x * 1.12, p.y * 0.86), 2.1, 0.0, front > 0.5 ? 0.62 : 1.0, 0.45) * (front > 0.5 ? 0.7 : 0.82);
  else if (kind == 4) c = ribbon(p, true);
  else if (kind == 5) c = ribbon(p, false);
  else if (kind == 6) c = haze(p);
  else c = sigil(p);
  float away = (1.0 - smoothstep(0.86, 1.0, abs(p.x))) * (1.0 - smoothstep(0.92, 1.03, p.y));
  gl_FragColor = c * away * power;
}`;

interface Engine {
  gl: WebGLRenderingContext;
  canvas: HTMLCanvasElement;
  spots: Record<string, WebGLUniformLocation | null>;
}

const WIDEST = 620;
const FRAME = 1000 / 32;
let engine: Engine | null | undefined;

function build(): Engine | null {
  const canvas = document.createElement('canvas');
  canvas.width = WIDEST;
  canvas.height = WIDEST * 2;
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
  });
  const program = gl?.createProgram();
  if (!gl || !program) return null;
  for (const [type, text] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  canvas.addEventListener('webglcontextlost', () => {
    engine = undefined; // o aparelho tomou a tela de volta: a próxima vez monta outra
  });
  const spots = Object.fromEntries(
    ['size', 'time', 'front', 'power', 'kind', 'dark', 'mid', 'hot'].map((name) => [
      name,
      gl.getUniformLocation(program, name),
    ]),
  );
  return { gl, canvas, spots };
}

const channels = (color: string): [number, number, number] => [
  parseInt(color.slice(1, 3), 16) / 255,
  parseInt(color.slice(3, 5), 16) / 255,
  parseInt(color.slice(5, 7), 16) / 255,
];

/** Desenha um instante do efeito no canvas. `false` quando o aparelho não tem WebGL. */
export function paintFlow(target: HTMLCanvasElement, flow: Flow, seconds: number): boolean {
  if (engine === undefined) engine = build();
  const context = target.getContext('2d');
  if (!engine || !context) return false;
  const { gl, canvas, spots } = engine;
  const { width, height } = target;
  gl.viewport(0, 0, width, height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(spots.size ?? null, width, height);
  gl.uniform1f(spots.time ?? null, seconds % 600);
  gl.uniform1f(spots.front ?? null, flow.behind ? 0 : 1);
  gl.uniform1f(spots.power ?? null, flow.power ?? 1);
  gl.uniform1i(spots.kind ?? null, ORDER.indexOf(flow.kind));
  gl.uniform3fv(spots.dark ?? null, channels(flow.colors[0]));
  gl.uniform3fv(spots.mid ?? null, channels(flow.colors[1]));
  gl.uniform3fv(spots.hot ?? null, channels(flow.colors[2]));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  context.clearRect(0, 0, width, height);
  // A tela de fora é maior: o desenho fica no canto de baixo.
  context.drawImage(canvas, 0, canvas.height - height, width, height, 0, 0, width, height);
  return true;
}

/** Mantém o efeito em movimento enquanto está à vista. Devolve como parar. */
export function runFlow(
  canvas: HTMLCanvasElement,
  flow: Flow,
  { animate = true }: { animate?: boolean } = {},
): () => void {
  let frame = 0;
  let last = 0;
  let onScreen = typeof IntersectionObserver === 'undefined';
  let slow = 0;
  let still = !animate;
  const start = Math.random() * 60;
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (now - last < FRAME) return;
    // Aparelho que não acompanha: depois de uns segundos assim, o efeito fica parado.
    slow = last && now - last > 90 ? slow + 1 : Math.max(0, slow - 1);
    last = now;
    if (!paintFlow(canvas, flow, start + now / 1000) || slow > 45) {
      still = true;
      cancelAnimationFrame(frame);
    }
  };
  const update = () => {
    cancelAnimationFrame(frame);
    last = 0;
    if (!still && onScreen && !document.hidden) frame = requestAnimationFrame(tick);
  };
  const resize = () => {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    const scale = Math.min(1, WIDEST / clientWidth, (WIDEST * 2) / clientHeight);
    canvas.width = Math.round(clientWidth * scale);
    canvas.height = Math.round(clientHeight * scale);
    paintFlow(canvas, flow, start + 2);
    update();
  };
  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  sizes?.observe(canvas);
  const views =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver((entries) => {
          onScreen = entries.some((entry) => entry.isIntersecting);
          update();
        });
  views?.observe(canvas);
  document.addEventListener('visibilitychange', update);
  resize();
  return () => {
    cancelAnimationFrame(frame);
    sizes?.disconnect();
    views?.disconnect();
    document.removeEventListener('visibilitychange', update);
  };
}
