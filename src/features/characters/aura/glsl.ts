/** O que todo desenho dos efeitos divide: as medidas, a projeção e o ruído (ADR-124). */

/** A caixa do efeito em volta da moldura do personagem: quanto mais larga, mais alta e quanto sobe o meio. */
export const BOX = { wide: 1.9, tall: 1.24, rise: 0.1 } as const;
/** De quanto de cima o efeito é visto: mais que o personagem, para casar com o pedestal e os anéis aparecerem. */
const TILT = 0.21;

const f = (value: number) => value.toFixed(4);

export const HEADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform mat4 cam;
uniform float time, turn, side, seed;
uniform vec4 shot;            // meio da imagem (x, y), quantas unidades cabem na metade da altura, e a largura da silhueta
uniform vec3 dark, mid, hot;
uniform vec4 P, Q, R;
uniform sampler2D noises, mask, art;
const float TAU = 6.2831853;
const float TILT = ${f(TILT)};
float hash(float n) { return fract(sin(n * 12.9898 + 4.1414) * 43758.5453); }
vec2 hash2(float n) { return vec2(hash(n), hash(n + 17.31)); }
vec4 hash4(float n) { return vec4(hash(n), hash(n + 7.13), hash(n + 19.7), hash(n + 31.9)); }
mat2 spin(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
// O chão é visto um pouco mais de cima do que a pessoa, como no pedestal.
vec4 project(vec3 p) { p.y -= p.z * TILT; return cam * vec4(p, 1.0); }
vec4 lit(vec3 c, float a) { return vec4(c, 1.0) * clamp(a, 0.0, 1.0); }
vec4 over(vec4 top, vec4 low) { return top + low * (1.0 - top.a); }
`;

/** Um retângulo do tamanho da caixa: `at` é o ponto do mundo, no plano da pessoa. */
export const SCREEN = `
out vec2 at;
void main() {
  vec2 c = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  at = shot.xy + (c * vec2(${f(BOX.wide)}, ${f(BOX.tall)}) + vec2(0.0, ${f(BOX.rise)})) * vec2(0.8, 1.0) * shot.z;
  gl_Position = vec4(c, 0.0, 1.0);
}`;

/** A silhueta de quem está no meio, borrada quanto se quiser. */
export const SHADOW = `
float body(vec2 p, float blur) {
  vec2 q = (p - shot.xy) / (shot.z * vec2(0.8, 1.0));
  vec2 uv = vec2(q.x / shot.w, q.y) * 0.5 + 0.5;
  vec2 far = abs(uv - 0.5);
  return textureLod(mask, uv, blur).a * step(max(far.x, far.y), 0.5);
}
`;
