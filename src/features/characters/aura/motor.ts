import { BOX, type Silhouette, type Viewpoint } from './caixa';
import { HEADER } from './glsl';
import { type Geometry, geometries } from './malhas';
import { arts, type Art } from './tintas';

/**
 * O motor dos efeitos (ADR-124): fogo, água, raio, engrenagens e o resto, em profundidade, com brilho que vaza. Uma tela só, fora
 * da página, desenha todos: o navegador limita quantas podem existir. Cada efeito sai em duas imagens, uma para trás e outra para
 * a frente de quem está no meio.
 */
export type Colors = readonly [string, string, string];
export interface Layer {
  /** O que faz o desenho: o GLSL dos vértices e o dos pontos. */
  vertex: string;
  fragment: string;
  geometry?: Geometry;
  /** Quantas cópias; cada uma se sabe pelo número. */
  count?: number;
  /** Passos ao longo de cada fita. */
  steps?: number;
  /** Do mais escuro ao mais quente, em `#rrggbb`. */
  colors: Colors;
  p?: readonly number[];
  q?: readonly number[];
  r?: readonly number[];
  art?: Art;
  /** Peça inteira: esconde o que está atrás. */
  solid?: boolean;
  /** Q.x vira a hora do aparelho, de 0 a 12. */
  clock?: boolean;
  /** Só atrás (-1) ou só na frente (1); sem isto, aparece dos dois lados e cada ponto cai no seu. */
  only?: 1 | -1;
}
export interface Style {
  layers: readonly Layer[];
  /** Quanto a luz vaza em volta do que brilha. */
  bloom: number;
}
/** O que entra por cima do efeito de sempre: a força dele e as camadas de uma entrada, com o relógio delas. */
export interface Extra {
  power: number;
  layers: readonly Layer[];
  seconds: number;
}
const NOTHING: Extra = { power: 1, layers: [], seconds: 0 };

const FAR = 13.2;
/** Metade do que a câmera vê, na altura, onde a pessoa está. */
const HALF = Math.tan((8.7 * Math.PI) / 180) * 13.22;
const MAX = 1100;
const NAMES = [
  'cam',
  'time',
  'turn',
  'side',
  'seed',
  'shot',
  'dark',
  'mid',
  'hot',
  'P',
  'Q',
  'R',
  'noises',
  'mask',
  'art',
] as const;
type Name = (typeof NAMES)[number];

interface Program {
  program: WebGLProgram;
  /** Nulo enquanto o aparelho ainda monta o desenho. */
  at: Record<Name, WebGLUniformLocation | null> | null;
}
/** `falta`: alguma camada ainda está sendo montada. `perdeu`: o aparelho tomou a tela de volta. */
export type Outcome = 'pronto' | 'falta' | 'perdeu';
/** As telas de trabalho de um tamanho. */
interface Boards {
  drawn: Board;
  ink: WebGLRenderbuffer;
  depth: WebGLRenderbuffer;
  pass: WebGLFramebuffer;
  small: [Board, Board];
  tiny: [Board, Board];
}
/** Quantos tamanhos ficam prontos ao mesmo tempo. */
const SIZES = 5;
interface Board {
  frame: WebGLFramebuffer;
  texture: WebGLTexture;
}

const FULL = `#version 300 es
out vec2 uv;
void main() {
  vec2 c = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  uv = c * 0.5 + 0.5;
  gl_Position = vec4(c, 0.0, 1.0);
}`;
/** Ruído que emenda nas bordas: ondas largas, as mesmas de outro sorteio, manchas redondas e grão. */
const NOISE = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
float h(vec2 p, float s) { p = mod(p, s); return fract(sin(dot(p, vec2(127.1, 311.7)) + s * 3.7) * 43758.5453); }
vec2 g(vec2 p, float s, float k) { p = mod(p, s); float a = fract(sin(dot(p, vec2(269.5, 183.3)) + k * 17.0) * 43758.5453) * 6.2831853; return vec2(cos(a), sin(a)); }
float perlin(vec2 x, float s, float k) {
  vec2 p = x * s, i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(dot(g(i, s, k), f), dot(g(i + vec2(1, 0), s, k), f - vec2(1, 0)), u.x),
    mix(dot(g(i + vec2(0, 1), s, k), f - vec2(0, 1)), dot(g(i + vec2(1, 1), s, k), f - vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 x, float s, float k) { float v = 0.0, a = 1.0; for (int i = 0; i < 4; i++) { v += perlin(x, s, k + float(i)) * a; s *= 2.0; a *= 0.5; } return v; }
float cells(vec2 x, float s) {
  vec2 p = x * s, i = floor(p), f = fract(p); float d = 9.0;
  for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec2 c = vec2(z, y), o = vec2(h(i + c, s), h(i + c + 57.0, s));
    d = min(d, length(c + o - f));
  }
  return d;
}
void main() {
  color = vec4(0.5 + fbm(uv, 4.0, 1.0) * 0.62, 0.5 + fbm(uv, 4.0, 9.0) * 0.62, 1.0 - cells(uv, 8.0) * 0.95, h(floor(uv * 256.0), 256.0));
}`;
const BLUR = `#version 300 es
precision highp float;
in vec2 uv; out vec4 color; uniform sampler2D from; uniform vec2 by;
void main() {
  color = texture(from, uv) * 0.227027;
  color += (texture(from, uv + by * 1.384615) + texture(from, uv - by * 1.384615)) * 0.316216;
  color += (texture(from, uv + by * 3.230769) + texture(from, uv - by * 3.230769)) * 0.070270;
}`;
/** O desenho mais a luz que vaza dele, sumindo antes da borda da caixa. */
const FINISH = `#version 300 es
precision highp float;
in vec2 uv; out vec4 color; uniform sampler2D from, near, wide; uniform float bloom;
void main() {
  vec4 c = texture(from, uv), g = texture(near, uv) * 0.55 + texture(wide, uv) * 0.75;
  vec3 light = c.rgb + g.rgb * bloom * (1.0 - c.rgb * 0.5);
  float a = clamp(max(c.a, max(light.r, max(light.g, light.b))), 0.0, 1.0);
  vec2 e = smoothstep(vec2(0.0), vec2(0.09, 0.05), min(uv, 1.0 - uv));
  color = vec4(min(light, vec3(a)), a) * e.x * e.y;
}`;

const channels = (color: string) =>
  [1, 3, 5].map((from) => (parseInt(color.slice(from, from + 2), 16) / 255) ** 1);

/** Manda montar, sem esperar. */
function launch(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, text] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('sem memória para o efeito');
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return program;
}
function check(gl: WebGL2RenderingContext, program: WebGLProgram): WebGLProgram {
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const logs = (gl.getAttachedShaders(program) ?? []).map((one) => gl.getShaderInfoLog(one));
    throw new Error(`efeito não montou: ${logs.join(' ')} ${gl.getProgramInfoLog(program) ?? ''}`);
  }
  return program;
}

export function createMotor() {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
  });
  if (!context) throw new Error('aparelho sem WebGL 2');
  const gl = context;
  let lost = false;
  canvas.addEventListener('webglcontextlost', () => {
    lost = true;
  });
  const empty = gl.createVertexArray();
  const programs = new Map<string, Program>();
  const plain = new Map<string, WebGLProgram>();
  const shapes = geometries(gl);
  const paints = arts(gl);

  const sheet = (width: number, height: number, repeat = false): Board => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { frame, texture };
  };
  const simple = (fragment: string) => {
    let program = plain.get(fragment);
    if (!program) {
      program = check(gl, launch(gl, FULL, fragment));
      plain.set(fragment, program);
    }
    gl.useProgram(program);
    return program;
  };
  const cover = () => {
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const plug = (unit: number, texture: WebGLTexture | null) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  };

  const noise = sheet(256, 256, true);
  gl.viewport(0, 0, 256, 256);
  simple(NOISE);
  cover();
  gl.bindTexture(gl.TEXTURE_2D, noise.texture);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

  /** A silhueta de cada um fica no aparelho enquanto ele existir. */
  const shadows = new WeakMap<Silhouette, { texture: WebGLTexture; stamp: number }>();
  const nobody = sheet(1, 1).texture;
  const shadowOf = (who: Silhouette | null): WebGLTexture => {
    if (!who) return nobody;
    let kept = shadows.get(who);
    if (kept?.stamp === who.stamp) return kept.texture;
    const texture = kept?.texture ?? gl.createTexture();
    plug(1, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, who.image);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (!kept) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    kept = { texture, stamp: who.stamp };
    shadows.set(who, kept);
    return texture;
  };

  const drop = ({ drawn, ink, depth, pass, small, tiny }: Boards) => {
    for (const { texture, frame } of [drawn, ...small, ...tiny]) {
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(frame);
    }
    gl.deleteRenderbuffer(ink);
    gl.deleteRenderbuffer(depth);
    gl.deleteFramebuffer(pass);
  };
  const sizes = new Map<string, Boards>();
  /** As telas deste tamanho; as que ninguém usa há mais tempo dão lugar às novas. */
  const fit = (width: number, height: number): Boards => {
    const key = `${String(width)}x${String(height)}`;
    const kept = sizes.get(key);
    if (kept) {
      sizes.delete(key);
      sizes.set(key, kept);
      return kept;
    }
    const oldest = [...sizes].slice(0, Math.max(0, sizes.size - SIZES + 1));
    for (const [name, boards] of oldest) {
      drop(boards);
      sizes.delete(name);
    }
    const drawn = sheet(width, height);
    const [ink, depth, pass] = [
      gl.createRenderbuffer(),
      gl.createRenderbuffer(),
      gl.createFramebuffer(),
    ];
    gl.bindRenderbuffer(gl.RENDERBUFFER, ink);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA8, width, height);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.DEPTH_COMPONENT24, width, height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pass);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ink);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    const pair = (by: number): [Board, Board] => {
      const [w, h] = [Math.max(1, Math.round(width / by)), Math.max(1, Math.round(height / by))];
      return [sheet(w, h), sheet(w, h)];
    };
    const made = { drawn, ink, depth, pass, small: pair(4), tiny: pair(16) };
    sizes.set(key, made);
    return made;
  };

  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  /** O desenho da camada; nulo enquanto o aparelho monta. */
  const program = (layer: Layer): Required<Program> | null => {
    const key = layer.vertex + layer.fragment;
    let made = programs.get(key);
    if (!made) {
      made = { program: launch(gl, HEADER + layer.vertex, HEADER + layer.fragment), at: null };
      programs.set(key, made);
      if (parallel) return null;
    }
    if (!made.at) {
      const done =
        !parallel ||
        (gl.getProgramParameter(made.program, parallel.COMPLETION_STATUS_KHR) as boolean);
      if (!done) return null;
      check(gl, made.program);
      made.at = Object.fromEntries(
        NAMES.map((name) => [name, gl.getUniformLocation(made.program, name)]),
      ) as NonNullable<Program['at']>;
    }
    return made;
  };

  /** Câmera do personagem, com a moldura do efeito em volta. */
  const lens = ({ high, near, across, size: grow }: Viewpoint, half: number) => {
    // O olho fica um pouco acima do meio e olha para ele.
    const lift = 0.69 / near;
    const long = Math.hypot(lift, FAR);
    const [s, c] = [lift / long, FAR / long];
    const k = long / half;
    const [a, b] = [k / 0.8 / BOX.wide, k / BOX.tall];
    const [n, z] = [1, 40];
    const g = grow;
    // Coluna por coluna: x, y, z e a posição.
    const eye = [across, high + lift, FAR] as const;
    const row = (x: number, y: number, w: number): [number, number, number, number] => {
      const [vx, vy, vz] = [x, y * c - w * s, y * s + w * c];
      return [a * vx, b * vy + (BOX.rise / BOX.tall) * vz, (-(z + n) / (z - n)) * vz, -vz];
    };
    const move = row(-eye[0], -eye[1], -eye[2]);
    move[2] -= (2 * z * n) / (z - n);
    return new Float32Array([...row(g, 0, 0), ...row(0, g, 0), ...row(0, 0, g), ...move]);
  };

  /** Pinta um lado do efeito e deixa pronto na tela de fora. */
  const paint = (
    style: Style,
    way: 1 | -1,
    seconds: number,
    view: Viewpoint,
    who: Silhouette | null,
    extra: Extra,
    [width, height]: readonly [number, number],
  ): boolean => {
    let waiting = false;
    const { drawn, pass, small, tiny } = fit(width, height);
    const half = HALF / view.near;
    const shadow = shadowOf(who);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pass);
    gl.viewport(0, 0, width, height);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    plug(0, noise.texture);
    plug(1, shadow);
    const matrix = lens(view, half);
    const paintLayer = (layer: Layer, index: number, time: number) => {
      if (layer.only && layer.only !== way) return;
      const made = program(layer);
      if (!made?.at) {
        waiting = true;
        return;
      }
      const { at } = made;
      gl.useProgram(made.program);
      plug(2, layer.art ? paints(layer.art) : null);
      gl.uniform1i(at.noises, 0);
      gl.uniform1i(at.mask, 1);
      gl.uniform1i(at.art, 2);
      gl.uniformMatrix4fv(at.cam, false, matrix);
      gl.uniform1f(at.time, time);
      gl.uniform1f(at.turn, view.turn);
      gl.uniform1f(at.side, way);
      gl.uniform1f(at.seed, index);
      gl.uniform4f(
        at.shot,
        view.across / view.size,
        view.high / view.size,
        half / view.size,
        who?.wide ?? 0,
      );
      gl.uniform3fv(at.dark, channels(layer.colors[0]));
      gl.uniform3fv(at.mid, channels(layer.colors[1]));
      gl.uniform3fv(at.hot, channels(layer.colors[2]));
      for (const [spot, values] of [
        [at.P, layer.p],
        [at.Q, layer.q],
        [at.R, layer.r],
      ] as const)
        gl.uniform4fv(
          spot,
          [0, 1, 2, 3].map((slot) => values?.[slot] ?? 0),
        );
      if (layer.clock) {
        const now = new Date();
        const hour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
        gl.uniform4f(at.Q, hour % 12, 0, 0, 0);
      }
      gl.depthMask(layer.solid === true);
      const count = layer.count ?? 1;
      if (layer.geometry === undefined) cover();
      else if (layer.geometry === 'quadro') {
        gl.bindVertexArray(empty);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      } else if (layer.geometry === 'fita') {
        gl.bindVertexArray(empty);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, ((layer.steps ?? 32) + 1) * 2, count);
      } else {
        const shape = shapes(layer.geometry);
        gl.bindVertexArray(shape.array);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, shape.count, count);
      }
    };
    // Na entrada, o efeito de sempre vai aparecendo aos poucos, e as camadas dela vêm por cima, inteiras.
    gl.blendColor(extra.power, extra.power, extra.power, extra.power);
    gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE_MINUS_SRC_ALPHA);
    if (extra.power > 0)
      style.layers.forEach((layer, index) => {
        paintLayer(layer, index, seconds);
      });
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    extra.layers.forEach((layer, index) => {
      paintLayer(layer, index, extra.seconds);
    });
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, pass);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, drawn.frame);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    // A luz que vaza: uma perto e outra larga.
    const blur = simple(BLUR);
    gl.uniform1i(gl.getUniformLocation(blur, 'from'), 0);
    const by = gl.getUniformLocation(blur, 'by');
    let from = drawn.texture;
    for (const [pair, scale] of [
      [small, 4],
      [tiny, 16],
    ] as const) {
      const [w, h] = [
        Math.max(1, Math.round(width / scale)),
        Math.max(1, Math.round(height / scale)),
      ];
      gl.viewport(0, 0, w, h);
      for (let round = 0; round < 2; round += 1) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, pair[0].frame);
        plug(0, from);
        gl.uniform2f(by, 1 / w, 0);
        cover();
        gl.bindFramebuffer(gl.FRAMEBUFFER, pair[1].frame);
        plug(0, pair[0].texture);
        gl.uniform2f(by, 0, 1 / h);
        cover();
        from = pair[1].texture;
      }
    }
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    const finish = simple(FINISH);
    plug(0, drawn.texture);
    plug(1, small[1].texture);
    plug(2, tiny[1].texture);
    gl.uniform1i(gl.getUniformLocation(finish, 'from'), 0);
    gl.uniform1i(gl.getUniformLocation(finish, 'near'), 1);
    gl.uniform1i(gl.getUniformLocation(finish, 'wide'), 2);
    gl.uniform1f(gl.getUniformLocation(finish, 'bloom'), style.bloom);
    cover();
    return !waiting;
  };

  return {
    /** Desenha um lado do efeito no canvas da página. */
    draw(
      target: HTMLCanvasElement,
      style: Style,
      way: 1 | -1,
      seconds: number,
      view: Viewpoint,
      who: Silhouette | null,
      extra: Extra = NOTHING,
    ): Outcome {
      if (lost) return 'perdeu';
      const [width, height] = [Math.min(target.width, MAX), Math.min(target.height, MAX)];
      const whole = paint(style, way, seconds, view, who, extra, [width, height]);
      const paper = target.getContext('2d');
      if (!paper) return 'perdeu';
      paper.clearRect(0, 0, target.width, target.height);
      paper.drawImage(canvas, 0, 0, width, height, 0, 0, target.width, target.height);
      return whole ? 'pronto' : 'falta';
    },
  };
}
export type Motor = ReturnType<typeof createMotor>;
