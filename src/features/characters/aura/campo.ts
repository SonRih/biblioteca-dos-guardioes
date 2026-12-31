import { SCREEN, SHADOW } from './glsl';
import type { Colors, Layer } from './motor';

export interface Tuning {
  p?: readonly number[];
  q?: readonly number[];
  r?: readonly number[];
  only?: 1 | -1;
}

/**
 * Fogo e energia: cada ponto volta no tempo, contra a corrente, e vê se passou por onde a chama nasce (o contorno de quem
 * está no meio e o anel do chão). Assim as línguas saem do corpo, sobem e se enrolam, sem guardar nada entre um quadro e outro.
 *
 * P: velocidade, quanto se enrola, quanto dura e o tamanho dos detalhes. Q: quanto nasce do corpo, quanto nasce do chão, o raio
 * do anel e quanto a corrente fecha para o meio. R: quanto é cheio em vez de línguas e quanto a da
 * frente dura.
 */
const FLOW = `
in vec2 at; out vec4 color;
${SHADOW}
// O ruído é lido sem escolher detalhe: dentro do laço, o aparelho teria de comparar vizinhos a cada passo.
vec2 stream(vec2 p, float t) {
  vec2 big = textureLod(noises, vec2(p.x * 0.16, p.y * 0.11 - t * 0.10 * P.x) * P.w, 0.0).rg - 0.5;
  vec2 low = textureLod(noises, vec2(p.x * 0.42 + 0.3, p.y * 0.27 - t * 0.28 * P.x) * P.w, 0.0).gr - 0.5;
  return vec2((big.x * 2.0 + low.x * 1.3) * P.y - p.x * Q.w * smoothstep(0.0, 2.4, p.y), 1.0 + (big.y + low.y) * 0.7);
}
float spark(vec2 p, float when) {
  when *= P.x * 0.59;
  float round_ = textureLod(noises, vec2(p.x * 0.5, when * 0.33 + p.y * 0.21) * P.w + seed * 0.37, 0.0).b;
  float grain = textureLod(noises, vec2(p.x * 0.9 + 0.5, when * 0.6 + p.y * 0.4) * P.w, 0.0).r;
  return smoothstep(0.22 - R.x, 0.78 - R.x * 0.3, round_ * 0.7 + grain * 0.5);
}
float ring(float x) { x /= Q.z; return -side * sqrt(max(0.0, 1.0 - x * x)) * Q.z * TILT; }
// Quanto calor há aqui: x, o calor; y, há quanto tempo saiu; z, onde nasceu.
vec3 trace(vec2 p) {
  const int N = 18;
  float lasts = side > 0.0 ? P.z * R.y : P.z;
  float slice = lasts / float(N), age = 0.0, first = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 best = vec3(0.0);
  float sum = 0.0;
  for (int i = 0; i < N; i++) {
    float go = i == 0 ? slice * first : slice;
    vec2 from = p;
    p -= stream(p, time - age) * P.x * go;
    // O anel é uma linha: acha o instante exato em que o caminho passou por ela.
    float above = from.y - ring(from.x), below = p.y - ring(p.x);
    if (Q.y > 0.0 && above >= 0.0 && below < 0.0) {
      float k = above / (above - below);
      vec2 q = mix(from, p, k);
      float x = q.x / Q.z;
      if (abs(x) < 1.0) {
        float when = age + go * k;
        float heat = Q.y * smoothstep(1.0, 0.8, abs(x)) * spark(vec2(q.x * 1.3 + side, 0.0), time - when) * (1.0 - when / lasts);
        heat *= smoothstep(0.0, 0.07 * lasts, when);
        sum += heat * 3.0;
        if (heat > best.x) best = vec3(heat, when, q.x);
      }
    }
    age += go;
    if (Q.x > 0.0 && side < 0.0) {
      float heat = body(p, 2.6) * Q.x * spark(p, time - age) * (1.0 - age / lasts);
      sum += heat;
      if (heat > best.x) best = vec3(heat, age, p.x);
    }
  }
  best.x = mix(best.x, min(sum * 2.6 / float(N), 1.0), 0.45 + R.x);
  // Some antes do alto da caixa, mesmo saindo de uma asa.
  best.x *= smoothstep(4.3, 3.1, at.y);
  return best;
}
`;
const flow =
  (fragment: string, base: Required<Omit<Tuning, 'only'>>) =>
  (colors: Colors, options: Tuning = {}): Layer => ({
    vertex: SCREEN,
    fragment: FLOW + fragment,
    colors,
    ...base,
    ...options,
  });

export const fire = flow(
  `void main() {
  vec3 h = trace(at);
  float fine = texture(noises, vec2(at.x * 0.9, at.y * 0.5 - time * 0.9) * P.w).r;
  float heat = (h.x * 1.55 - (fine - 0.42) * 0.55 * (0.4 + h.y)) * smoothstep(0.0, 0.08, h.x);
  float a = smoothstep(0.10, 0.34, heat);
  vec3 c = mix(dark, mid, smoothstep(0.14, 0.46, heat));
  c = mix(c, hot, smoothstep(0.44, 0.80, heat));
  c = mix(c, vec3(1.0, 0.97, 0.86), smoothstep(0.82, 1.15, heat) * 0.85);
  color = vec4(c * a, a * mix(0.55, 0.95, smoothstep(0.2, 0.7, heat)));
}`,
  { p: [1.7, 0.62, 0.95, 1], q: [1, 1, 0.92, 0.16], r: [0, 0.42] },
);

/** Energia: o halo colado no corpo e as pontas que sobem depressa, em fios. */
export const energy = flow(
  `void main() {
  vec3 h = trace(at);
  float ray = texture(noises, vec2(at.x * 1.7, at.y * 0.10 - time * 0.55) * P.w).r;
  float thin = texture(noises, vec2(at.x * 4.1 + 0.3, at.y * 0.16 - time * 0.9) * P.w).g;
  float heat = (h.x * 1.5 - (ray - 0.42) * 0.9 - (thin - 0.45) * 0.45) * smoothstep(0.0, 0.12, h.x);
  float a = smoothstep(0.12, 0.62, heat);
  vec3 c = mix(dark, mid, smoothstep(0.10, 0.42, heat));
  c = mix(c, hot, smoothstep(0.42, 0.95, heat));
  float skin = side < 0.0 ? body(at, 3.4) * 0.75 + body(at, 4.6) * 0.45 : 0.0;
  float beat = 0.85 + 0.15 * sin(time * 5.0);
  color = vec4(c * a * 0.9, a * 0.6);
  color = over(color, vec4(mid, 0.7) * skin * 0.55 * beat);
}`,
  { p: [3.1, 0.3, 0.62, 1.25], q: [1, 0.7, 0.8, 0.34], r: [0.1, 0.3] },
);

/** A luz do efeito na borda de quem está no meio. P: força, de que lado vem (x, y) e quanto treme. */
const RIM = `
in vec2 at; out vec4 color;
${SHADOW}
void main() {
  float here = body(at, 0.0);
  if (here < 0.02) discard;
  vec2 way = normalize(P.yz + vec2(0.0001));
  float open = 1.0 - body(at - way * 0.09, 2.0);
  float edge = smoothstep(0.35, 0.95, 1.0 - body(at, 2.6) + open * 0.45);
  float low = mix(1.0, smoothstep(2.6, 0.0, at.y), Q.x);
  float beat = 1.0 - P.w * texture(noises, vec2(time * 0.9, 0.3)).r;
  vec3 c = mix(mid, hot, edge) * edge * P.x * low * beat * here;
  color = vec4(c, max(c.r, max(c.g, c.b)) * 0.6);
}`;
export const rim = (
  colors: Colors,
  power: number,
  {
    from = [0, -1],
    shake = 0.3,
    low = 0,
  }: { from?: readonly [number, number]; shake?: number; low?: number } = {},
): Layer => ({
  vertex: SCREEN,
  fragment: RIM,
  colors,
  only: 1,
  p: [power, ...from, shake],
  q: [low],
});
