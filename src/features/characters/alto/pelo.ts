import {
  type BufferGeometry,
  Color,
  CustomBlending,
  DoubleSide,
  FrontSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  MeshBasicMaterial,
  MeshLambertMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  SrcAlphaFactor,
  Vector2,
  Vector3,
} from 'three';

import { type Light, SHADING } from './luz';

/**
 * O pelo dos mascotes (ADR-123): a pele é desenhada em camadas, cada uma um pouco mais para fora, e em cada camada só aparecem os
 * fios que chegam até ali. Para que lado o pelo deita e quanto mede vem em cada ponto da malha.
 */
const LAYERS = 18;
const FEW = 8;
/** O comprimento que o número cheio guarda, igual a `PELO` em `scripts/arte/criaturas/bicho.py`. */
const LONGEST = 0.25;

const heights = (layers: number) =>
  Float32Array.from({ length: LAYERS }, (_, i) => Math.min(i / Math.max(layers - 1, 1), 1));

/** A mesma malha, repetida em camadas numa chamada só. */
export function coat(skin: BufferGeometry, few: boolean, scales: boolean): InstancedBufferGeometry {
  const layers = scales ? 1 : few ? FEW : LAYERS;
  const fur = new InstancedBufferGeometry();
  fur.setIndex(skin.getIndex());
  for (const [name, attribute] of Object.entries(skin.attributes))
    fur.setAttribute(name, attribute);
  fur.setAttribute('camada', new InstancedBufferAttribute(heights(layers), 1));
  fur.instanceCount = layers;
  return fur;
}
/** No aparelho que não acompanha: as mesmas pontas, com menos camadas no meio. */
export function thin(fur: InstancedBufferGeometry) {
  if (fur.instanceCount <= FEW) return;
  const layer = fur.getAttribute('camada') as InstancedBufferAttribute;
  layer.copyArray(heights(FEW));
  layer.needsUpdate = true;
  fur.instanceCount = FEW;
}

/** A ponta do fio se mistura com o que está atrás dela; a página nunca aparece através do bicho, porque a pele sai antes. */
const SOFT = {
  blending: CustomBlending,
  blendSrc: SrcAlphaFactor,
  blendDst: OneMinusSrcAlphaFactor,
  blendSrcAlpha: OneFactor,
  blendDstAlpha: OneMinusSrcAlphaFactor,
} as const;

const GROW = `
#include <begin_vertex>
{
  float mede = _pelo.w * ${LONGEST.toFixed(3)} * uComp;
  #ifdef COBERTO
    mede *= 1.0 - 0.94 * clamp(dot(_cobre.xyz, uCobre), 0.0, 1.0);
  #endif
  float cai = length(_pelo.xyz);
  float h = camada;
  transformed += mede * (normalize(normal) * h * (1.0 - 0.5 * cai * h) + (_pelo.xyz + uVento * 0.35) * h * (0.30 + 0.75 * h));
  vBase = position;
  vPele = normalize(normal);
  vCamada = h;
  vMede = mede;
}`;
const NOISE = `
float sorte(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 sortes(vec3 p) { return vec3(sorte(p), sorte(p + 17.3), sorte(p + 41.7)); }
float nuvem(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(sorte(i), sorte(i + vec3(1,0,0)), f.x), mix(sorte(i + vec3(0,1,0)), sorte(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(sorte(i + vec3(0,0,1)), sorte(i + vec3(1,0,1)), f.x), mix(sorte(i + vec3(0,1,1)), sorte(i + vec3(1,1,1)), f.x), f.y), f.z);
}`;
/** Um fio por casa de uma grade fina; perto da ponta ele afina, e mechas inteiras são mais curtas ou mais longas. */
const STRANDS = `
float longe = 0.0;
float dono = 0.5, tufo = nuvem(vBase * 15.0) * 0.6 + nuvem(vBase * 34.0) * 0.4;
float cobre = 1.0;
{
  // a grade é torta e ondulada: alinhada com o corpo, os fios formariam fileiras, como num tricô
  vec3 q = mat3(0.7373, -0.3286, 0.5903, 0.6142, 0.6846, -0.3925, -0.2811, 0.6507, 0.7054) * vBase * uFios;
  q += 1.1 * vec3(nuvem(vBase * 47.0), nuvem(vBase * 47.0 + 9.0), nuvem(vBase * 47.0 + 21.0));
  vec3 casa = floor(q);
  vec3 z = sortes(casa);
  vec3 d = fract(q) - 0.5 - (z - 0.5) * 0.5;
  d -= vPele * dot(d, vPele);
  float alto = (0.55 + 0.45 * z.x) * (0.50 + 0.62 * tufo);
  float raio = 0.66 * pow(max(1.0 - vCamada / alto, 0.0), 0.6);
  float r = length(d);
  // de longe, vários fios caem no mesmo ponto da tela: em vez de chuvisco, fica a média deles
  longe = smoothstep(0.55, 1.5, length(fwidth(vBase)) * uFios);
  dono = mix(z.y, 0.5, longe);
  if (vCamada > 0.001) {
    cobre = vCamada < alto ? clamp((raio - r) / max(fwidth(r), 1e-4) + 0.5, 0.0, 1.0) : 0.0;
    float media = 0.80 * (0.50 + 0.62 * tufo);
    cobre = mix(cobre, clamp((media - vCamada) * 2.6 + 0.25, 0.0, 1.0), longe);
    if (cobre <= 0.04 || vMede < 0.002) discard;
  }
}
vec3 dobra = vec3(0.0);
float junta = 1.0;
#ifdef ESCAMAS
{
  // cada escama é a casa mais próxima de um ponto sorteado; a junta entre duas fica escura
  vec3 q = vBase * ESCAMAS, casa = floor(q);
  float perto = 9.0, segundo = 9.0; vec3 dela = vec3(0.0);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 c = casa + vec3(x, y, z);
    vec3 a = c + 0.5 + (sortes(c) - 0.5) * 0.62 - q;
    float r = dot(a, a);
    if (r < perto) { segundo = perto; perto = r; dela = a; } else if (r < segundo) segundo = r;
  }
  junta = smoothstep(0.02, 0.26, sqrt(segundo) - sqrt(perto));
  float vista = 1.0 - smoothstep(0.5, 1.6, length(fwidth(vBase)) * ESCAMAS);
  junta = mix(0.86, junta, vista);
  dobra = -dela * 0.75 * vista;
  dono = mix(0.5, fract(perto * 7.0), 0.5 * vista);
}
#endif
vec3 tinta = mix(mix(diffuse, uCor3, vColor.a), uCor2, vColor.b) * pow(vColor.g * 1.22, 2.2);
tinta *= mix(0.56, 1.06, junta);
float raso = 1.0 - smoothstep(0.006, 0.040, vMede);
tinta *= mix(mix(0.93, 1.07, dono), 1.0, raso * 0.7) * mix(mix(0.84, 1.14, tufo), 1.0, raso * 0.6);
diffuseColor = vec4(tinta, cobre);`;

export function furMaterial(
  light: Light,
  length: { value: number },
  wind: { value: Vector3 },
  {
    scales = 0,
    covered,
  }: {
    /** Escamas por unidade, em quem não tem pelo. */
    scales?: number | undefined;
    /** Quais trajes estão vestidos: debaixo deles o pelo fica raso. */
    covered?: { value: Vector3 } | undefined;
  } = {},
) {
  const uCor2 = { value: new Color() };
  const uCor3 = { value: new Color() };
  /** A cor do que acende sozinho: brasa, runa, aurora. */
  const uBrasa = { value: new Color() };
  const material = new MeshLambertMaterial({ side: FrontSide, vertexColors: true, ...SOFT });
  material.defines = {
    ...(scales && { ESCAMAS: scales.toFixed(1) }),
    ...(covered && { COBERTO: '' }),
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, light.uniforms, {
      uCor2,
      uCor3,
      uBrasa,
      uComp: length,
      uVento: wind,
      ...(covered && { uCobre: covered }),
      uFios: { value: 100 },
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float camada; attribute vec4 _pelo; uniform float uComp; uniform vec3 uVento;
        #ifdef COBERTO
          attribute vec4 _cobre; uniform vec3 uCobre;
        #endif
        varying vec3 vBase, vPele; varying float vCamada, vMede;`,
      )
      .replace('#include <begin_vertex>', GROW);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n#define CLASSE 12
        varying vec3 vBase, vPele; varying float vCamada, vMede;
        uniform float uFios, uClarao; uniform vec3 uCor2, uCor3, uBrasa, uQuente, uFrio, uClaraoDe;
        ${NOISE}`,
      )
      .replace('void main() {', `#include <shadowmask_pars_fragment>\n${SHADING}\nvoid main() {`)
      .replace('#include <map_fragment>', STRANDS)
      .replace('#include <color_fragment>', '')
      .replace(
        '#include <opaque_fragment>',
        `{
          // o fundo do pelo é escuro, a ponta pega a luz; mecha a mecha a passagem para a sombra se quebra
          #ifdef ESCAMAS
            float pelado = 1.0;
          #else
            float pelado = 0.80;
          #endif
          float fundo = vMede < 0.002 ? pelado : mix(mix(0.72, 0.30, smoothstep(0.006, 0.040, vMede)), 1.0, smoothstep(0.0, 0.85, vCamada));
          fundo = mix(fundo, 0.86, 0.65 * longe * step(0.002, vMede));
          vec3 orm = vec3(vColor.r * mix(0.55, 1.0, fundo), 0.8, 0.0);
          // pelo raso é liso: a luz não se quebra nele
          float solto = smoothstep(0.006, 0.040, vMede);
          vec3 n = normalize(normal + solto * ((tufo - 0.5) * 0.55 * normalize(vViewPosition) + (dono - 0.5) * 0.25));
          #ifdef ESCAMAS
            n = normalize(normal + (viewMatrix * vec4(dobra, 0.0)).xyz * 0.55);
          #endif
          vec3 v = normalize(vViewPosition);
          outgoingLight = pinta(diffuseColor.rgb * mix(0.62, 1.12, fundo), n, n, v, directionalLights[0].direction, getShadowMask(), orm);
          #ifdef ESCAMAS
            // a escama brilha como couro polido
            outgoingLight += (tinta * 0.9 + 0.05) * brilho(n, normalize(directionalLights[0].direction + v), 34.0, 0.30, 0.85) * getShadowMask() * junta * 0.55;
          #endif
          // tom acima do branco é brasa: acende sozinho, na cor dela
          outgoingLight = mix(outgoingLight, uBrasa * mix(0.80, 1.45, fundo * mix(0.7, 1.0, dono)), smoothstep(1.05, 1.19, vColor.g * 1.22));
          if (uClarao > 0.0) {
            vec3 ate = uClaraoDe + vViewPosition;
            outgoingLight += diffuseColor.rgb * vec3(1.5, 0.95, 0.45) * uClarao * smoothstep(-0.1, 0.5, dot(normal, normalize(ate))) / (0.5 + 2.2 * dot(ate, ate));
          }
        }
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => `pelo-${String(scales)}-${String(Boolean(covered))}`;
  return { material, second: uCor2.value, third: uCor3.value, ember: uBrasa.value };
}

/** O que se sabe do olho, como a criatura foi gravada. */
export interface EyeData {
  iris: number;
  pupila: number;
  brilho: number;
  sclera: number;
  alto: number;
}
const EYE = `
{
  vec2 p = vUvOlho - 0.5;
  vec2 olha = p - uOlha;
  float r = length(olha) / uIris;
  float macio = max(fwidth(r), 1e-4);
  vec3 fora = mix(vec3(0.045, 0.035, 0.05), vec3(0.86, 0.85, 0.90), uBranco);
  // a íris clareia para baixo, com raios finos, e tem um aro escuro
  float volta = atan(olha.y, olha.x);
  float raios = 0.5 + 0.5 * sin(volta * 34.0 + sin(volta * 7.0) * 2.0);
  vec3 iris = diffuse * mix(0.34, 1.55, smoothstep(0.75, -0.95, olha.y / uIris)) * (0.90 + 0.16 * raios * smoothstep(0.35, 0.8, r));
  iris = mix(iris, diffuse * 0.10, smoothstep(0.80, 0.98, r));
  vec3 c = mix(iris, fora, clamp((r - 1.0) / macio + 0.5, 0.0, 1.0));
  // a pupila, redonda ou em fenda
  vec2 f = olha / uIris / vec2(0.50 * uFenda, 0.56);
  float pr = length(f);
  c = mix(vec3(0.012, 0.010, 0.018), c, clamp((pr - 1.0) / max(fwidth(pr), 1e-4) + 0.5, 0.0, 1.0));
  // sombra da pálpebra e os dois brilhos
  c *= mix(0.42, 1.0, smoothstep(uAlto * 0.95, uAlto * 0.10, p.y));
  vec2 b1 = (p - vec2(-0.30, 0.38) * uIris) / uIris;
  vec2 b2 = (p - vec2(0.34, -0.42) * uIris) / uIris;
  c = mix(c, vec3(1.0), smoothstep(0.27, 0.22, length(b1)));
  c = mix(c, vec3(1.0), 0.75 * smoothstep(0.14, 0.09, length(b2)));
  c += diffuse * uBrilho * smoothstep(1.1, 0.2, r);
  // piscar: a pálpebra desce sobre o desenho
  float linha = mix(uAlto * 1.25, -uAlto * 0.55, uPisca) + 0.10 * uAlto * cos(p.x * 9.0);
  float tampa = clamp((p.y - linha) / max(fwidth(p.y), 1e-5) + 0.5, 0.0, 1.0);
  vec3 palpebra = uPalpebra * mix(0.62, 0.95, smoothstep(0.5, -0.2, p.y));
  c = mix(c, mix(vec3(0.02, 0.015, 0.025), palpebra, smoothstep(0.0, uAlto * 0.22, p.y - linha)), tampa);
  diffuseColor = vec4(c, 1.0);
}`;
export function eyeMaterial(data: EyeData, blink: { value: number }, gaze: { value: Vector2 }) {
  const uPalpebra = { value: new Color() };
  const material = new MeshBasicMaterial({ side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uIris: { value: data.iris },
      uFenda: { value: data.pupila },
      uBrilho: { value: data.brilho },
      uBranco: { value: data.sclera },
      uAlto: { value: data.alto },
      uPisca: blink,
      uOlha: gaze,
      uPalpebra,
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vUvOlho;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUvOlho = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec2 vUvOlho; uniform vec2 uOlha; uniform vec3 uPalpebra;
        uniform float uIris, uFenda, uBrilho, uBranco, uAlto, uPisca;`,
      )
      .replace('#include <map_fragment>', EYE);
  };
  material.customProgramCacheKey = () => 'olho-de-bicho';
  return { material, lid: uPalpebra.value };
}
