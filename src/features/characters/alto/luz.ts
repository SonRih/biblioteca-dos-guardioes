import {
  BackSide,
  Color,
  DirectionalLight,
  DoubleSide,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type MeshStandardMaterial,
  NoColorSpace,
  PCFShadowMap,
  RepeatWrapping,
  Vector2,
  Vector3,
  Vector4,
  type WebGLRenderer,
} from 'three';

import type { ClosedSkin } from '../../../domain/characters/catalog';

/**
 * A luz e as superfícies dos personagens de acabamento alto (ADR-121): cada material do modelo é uma classe com conta
 * própria, e o contorno fino sai na cor escurecida da peça.
 */

/** Os nomes dos materiais no modelo; a ordem é o número da classe no shader. */
const FINISHES = [
  'pano',
  'couro',
  'metal',
  'placa',
  'osso',
  'pele',
  'fibra',
  'traco',
  'olho',
  'luz',
  'mecha',
  'vidro',
];
/** A luz de cada um: quente de um lado, fria do outro, e a cor do rastro da arma. */
const TONES: Record<ClosedSkin, { warm: string; cool: string; trail: string }> = {
  alvorada: { warm: '#ffd9a0', cool: '#9cc4ff', trail: '#ffc766' },
  vazio: { warm: '#e8c79a', cool: '#9fb4a8', trail: '#8fae9b' },
  relampago: { warm: '#ffc08a', cool: '#8fd0e0', trail: '#58c8ea' },
  rastreadora: { warm: '#fff0c0', cool: '#a8d8ff', trail: '#ffffff' },
};
/** E a de quem é vestido por peças. */
const PLAIN = { warm: '#ffe0b8', cool: '#b4ccff' };
const SUN = new Vector3(-0.62, 0.62, 0.52).normalize();

/** O sol com sombra e as cores que todos os materiais dividem. */
export function createLight(renderer: WebGLRenderer) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const sun = new DirectionalLight('#ffffff', 3);
  sun.target.position.set(0, 1.8, 0);
  sun.position.copy(SUN).multiplyScalar(9).add(sun.target.position);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -2.6,
    right: 2.6,
    top: 2.7,
    bottom: -2.7,
    near: 1,
    far: 18,
  });
  sun.shadow.bias = -0.0007;
  sun.shadow.normalBias = 0.018;
  sun.shadow.radius = 1.8;
  const uniforms = {
    uQuente: { value: new Color() },
    uFrio: { value: new Color() },
    uClarao: { value: 0 },
    uClaraoDe: { value: new Vector3() },
  };
  return {
    sun,
    uniforms,
    /** Acerta a luz para quem entrou em cena e devolve a cor do rastro; sem nome, a de quem é vestido por peças. */
    suit(figure: ClosedSkin | null): string | null {
      const { warm, cool } = figure ? TONES[figure] : PLAIN;
      uniforms.uQuente.value.set(warm);
      uniforms.uFrio.value.set(cool);
      return figure && TONES[figure].trail;
    },
  };
}
export type Light = ReturnType<typeof createLight>;

/**
 * A fita de cabelo lê a pintura de fio (tom, brilho, onde o fio acaba) e a cor do ponto. A cor vem em raiz quadrada, para
 * não perder degrau nos tons escuros.
 */
const STRAND = `
vec4 fio = texture2D(map, vMapUv);
{
  float falta = uRasgo + (1.0 - uRasgo) * fio.b - vMapUv.y;
  float borda = clamp(falta / max(fwidth(falta), 1e-5) + 0.5, 0.0, 1.0);
  if (borda <= 0.0) discard;
  diffuseColor = vec4(diffuseColor.rgb * vColor.rgb * vColor.rgb, borda);
}`;

/** A conta da luz de cada classe de material; o pelo dos mascotes usa a mesma. */
export const SHADING = `
vec3 estudio(vec3 r, float rough) {
  float k = mix(0.04, 0.50, rough);
  vec3 c = mix(vec3(0.035, 0.035, 0.05), vec3(0.42, 0.47, 0.60), smoothstep(-k * 0.6, k + 0.20, r.y));
  c = mix(c, vec3(0.10, 0.09, 0.09), smoothstep(-0.05, -0.55, r.y));
  c += vec3(2.3, 2.15, 1.9) * smoothstep(0.86 - k * 0.55, 0.93 + k * 0.22, dot(r, normalize(vec3(-0.62, 0.50, 0.60))));
  c += uFrio * 0.9 * smoothstep(0.84 - k * 0.5, 0.96 + k * 0.15, dot(r, normalize(vec3(0.92, 0.22, 0.10))));
  return c;
}
float brilho(vec3 n, vec3 h, float p, float a, float b) { return smoothstep(a, b, pow(max(dot(n, h), 0.0), p)); }

vec3 pinta(vec3 tinta, vec3 n, vec3 liso, vec3 v, vec3 l, float sombra, vec3 orm) {
#if CLASSE == 9
  return tinta;
#elif CLASSE == 11
  // lente e viseira: o que está atrás aparece, e a luz do estúdio passa por cima
  return tinta * mix(vec3(0.55, 0.55, 0.68), vec3(1.0), sombra) + estudio(reflect(-v, n), 0.06) * (0.10 + 0.75 * pow(1.0 - max(dot(n, v), 0.0), 3.0));
#elif CLASSE == 8
  return tinta * mix(vec3(0.66, 0.62, 0.74), vec3(1.05), 0.35 + 0.65 * sombra);
#elif CLASSE == 7
  return tinta * mix(vec3(0.60, 0.55, 0.65), vec3(1.0), sombra) + 0.10 * brilho(n, normalize(l + v), 40.0, 0.3, 0.9) * tinta;
#else
  float ao = orm.r, rough = orm.g;
  #if CLASSE == 5
    n = normalize(mix(n, liso, 0.22));
  #elif CLASSE == 10
    vec3 fino = n;
    n = normalize(mix(n, liso, 0.62));   // o cabelo pega luz como uma massa só, não fio a fio
  #endif
  #if CLASSE == 10
    float tom = orm.b;
    rough = 0.5;
    tinta *= mix(0.62, 1.16, tom);
  #endif
  float ndl = dot(n, l);
  vec3 h = normalize(l + v);
  float f = 1.0 - max(dot(n, v), 0.0);
  float ocl = (ao - 0.85) * 0.45;
  #if CLASSE == 0 || CLASSE == 6 || CLASSE == 12
    float claro = smoothstep(0.02, 0.24, ndl + ocl) * sombra;   // pano e pelo: passagem macia
  #elif CLASSE == 5
    float claro = smoothstep(0.02, 0.16, ndl + ocl) * mix(sombra, 1.0, 0.06);
  #elif CLASSE == 10
    // a passagem para a sombra é recortada pelos fios, como num desenho
    float claro = smoothstep(0.06, 0.20, ndl + ocl * 0.8 + (tom - 0.5) * 0.34) * mix(sombra, 1.0, 0.22);
  #else
    float claro = smoothstep(0.08, 0.18, ndl + ocl) * sombra;
  #endif
  float cheio = smoothstep(0.52, 0.74, ndl) * sombra;
  vec3 frio = vec3(0.36, 0.36, 0.52);
  #if CLASSE == 5
    frio = vec3(0.66, 0.42, 0.44);
  #elif CLASSE == 4
    frio = vec3(0.50, 0.41, 0.42);
  #elif CLASSE == 10
    frio = vec3(0.46, 0.40, 0.52);
  #elif CLASSE == 12
    frio = vec3(0.50, 0.48, 0.60);
  #endif
  vec3 cor = tinta * mix(frio, vec3(0.94, 0.91, 0.87), claro) + tinta * cheio * 0.30;
  // luz de céu: o que olha para cima não fica morto na sombra
  cor += tinta * vec3(0.10, 0.12, 0.17) * (0.5 + 0.5 * (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).y * n.y) * (1.0 - claro);
  float beira = claro * (1.0 - smoothstep(0.16, 0.40, ndl)) * sombra;
  #if CLASSE == 5
    cor += tinta * vec3(0.34, 0.03, -0.02) * beira;            // sangue na passagem para a sombra
    cor += vec3(0.16, 0.12, 0.10) * brilho(n, h, 26.0, 0.45, 0.95) * claro;
  #elif CLASSE == 4
    cor += tinta * vec3(0.16, 0.08, 0.0) * beira;
  #endif
  #if CLASSE == 10
  cor *= mix(vec3(0.60, 0.52, 0.66), vec3(1.0), smoothstep(0.10, 0.60, ao));
  #else
  cor *= mix(vec3(0.52, 0.47, 0.58), vec3(1.0), smoothstep(0.12, 0.85, ao));
  #endif

  #if CLASSE == 2
    vec3 r = reflect(-v, n);
    vec3 esp = estudio(r, rough);
    cor = tinta * (0.07 + esp * mix(0.50, 1.0, claro) * 1.45) * mix(0.35, 1.0, ao);
    cor += (tinta * 0.7 + 0.3) * brilho(n, h, mix(160.0, 20.0, rough), 0.35, 0.65) * claro * ao * 0.9;
  #elif CLASSE == 3
    float fr = 0.05 + 0.55 * pow(f, 4.0);
    cor += estudio(reflect(-v, n), rough * 0.8) * fr * ao;
    cor += vec3(0.55, 0.53, 0.50) * brilho(n, h, 90.0, 0.40, 0.62) * claro * ao;
  #elif CLASSE == 1
    cor += (tinta * 1.3 + 0.03) * brilho(n, h, 14.0, 0.45, 1.0) * claro * ao * 0.75;
  #elif CLASSE == 6
    cor += vec3(0.10, 0.11, 0.13) * brilho(n, h, 22.0, 0.35, 0.95) * claro * ao;
  #elif CLASSE == 0
    cor += tinta * pow(f, 3.0) * 0.55 * (0.4 + 0.6 * claro);    // felpa na borda
  #elif CLASSE == 10
    // o brilho corre ao longo do fio e anda com a luz e com quem olha; os riscos pintados o recortam
    vec3 dir = normalize(vFio + fino * (tom - 0.5) * 0.30);
    float th = dot(dir, h);
    float seda = pow(max(1.0 - th * th, 0.0), 24.0) * smoothstep(-0.25, 0.35, ndl);
    float risco = orm.g;
    cor += (tinta * 1.5 + vec3(0.09, 0.085, 0.085)) * risco * smoothstep(0.10, 0.62, seda) * ao * mix(0.25, 1.0, claro);
    cor += tinta * 0.55 * smoothstep(0.45, 0.95, seda) * smoothstep(0.45, 0.8, tom) * ao * claro;
  #endif

  // recorte: fio frio de um lado, quente do outro; metal e esmalte pegam mais
  float fio = smoothstep(0.62, 0.90, f) * smoothstep(0.25, 0.85, ao);
  #if CLASSE == 5
    fio *= 0.45;
  #elif CLASSE == 0 || CLASSE == 6
    fio *= 0.65;
  #elif CLASSE == 12
    fio *= 0.40;
  #endif
  cor += fio * (uFrio * smoothstep(0.10, 0.65, n.x) * 0.70 + uQuente * smoothstep(0.10, 0.65, -n.x) * 0.35) * (0.22 + tinta * 0.9);
  return cor;
#endif
}`;

/** Quanto cada material espalha a luz, nas peças que não trazem isso pintado. */
const ROUGH: Partial<Record<string, number>> = { metal: 0.3, placa: 0.34, couro: 0.5, osso: 0.6 };
/** A pintura das peças guarda claros até 1,22: em luz linear, isto devolve o branco ao lugar. */
const PAINT_GAIN = 1.567;
/** Peça montável: a cor de cada zona entra sobre a pintura neutra, e a máscara traz a segunda cor. */
const DYED = `
vec3 tinta = diffuse;
#ifdef USE_AOMAP
  tinta = mix(tinta, uCor2, texture2D(aoMap, vAoMapUv).r);
#endif
if (!gl_FrontFacing) tinta = mix(tinta, uForro.rgb, uForro.a);
#ifdef USE_MAP
  tinta *= texture2D(map, vMapUv).rgb * ${PAINT_GAIN.toFixed(3)};
#endif
#if CLASSE == 11
  diffuseColor.a = vColor.g * 1.22;
#else
  tinta *= pow(vColor.g * 1.22, 2.2);
#endif
diffuseColor.rgb = tinta;`;

/**
 * Roupa em camadas: o que está por baixo recua um pouco só na conta de quem aparece na frente, e assim uma dobra não fura
 * a de cima. O quanto vem gravado na peça; `uFundo` soma o que depende do que a pessoa vestiu.
 */
const SINK = `
float fundo = uFundo.x;
#ifdef USE_COLOR_ALPHA
  fundo += (1.0 - color.a) * 0.08 * uFundo.y;
#endif
vec4 atras = projectionMatrix * vec4(mvPosition.xy, mvPosition.z - fundo, 1.0);
gl_Position.z = atras.z / atras.w * gl_Position.w;`;
/** O cabelo comprido fica por cima da capa e da gola; o que está na cabeça não muda de lugar. */
const LONG_HAIR = `
vec4 frente = projectionMatrix * vec4(mvPosition.xy, mvPosition.z + 0.045 * smoothstep(2.62, 2.46, position.y), 1.0);
gl_Position.z = frente.z / frente.w * gl_Position.w;`;
/** A saia desvia das pernas ponto a ponto: o pano calculado só cuida dos nós. */
const AROUND_LEGS = `
#include <skinning_vertex>
for (int i = 0; i < 12; i += 2) {
  vec3 perna = uPernas[i + 1].xyz - uPernas[i].xyz;
  float k = clamp(dot(transformed - uPernas[i].xyz, perna) / dot(perna, perna), 0.0, 1.0);
  vec3 fora = transformed - uPernas[i].xyz - perna * k;
  float longe = max(length(fora), 1e-4);
  float raio = mix(uPernas[i].w, uPernas[i + 1].w, k);
  float h = clamp(0.5 + 0.5 * (longe - raio) / 0.03, 0.0, 1.0);
  transformed += fora / longe * (mix(raio, longe, h) + 0.03 * h * (1.0 - h) - longe) * saia;
}`;
/** O que muda em cada malha, além da cor. */
export interface Layer {
  /** Quanto a malha inteira recua, e quantas vezes vale o recuo gravado em cada ponto dela. */
  sink?: Vector2;
  /** As pernas, em pano que cai em volta delas. */
  legs?: Vector4[];
}
const LEVEL = new Vector2(0, 1);
const layered = (vertex: string, legs: boolean) =>
  vertex
    .replace(
      '#include <common>',
      `#include <common>\nuniform vec2 uFundo;${legs ? '\nuniform vec4 uPernas[12];\nattribute float saia;' : ''}`,
    )
    .replace('#include <skinning_vertex>', legs ? AROUND_LEGS : '#include <skinning_vertex>');

const LOCK = 'mecha';
const worn = (from: MeshStandardMaterial) => ({
  value: (from.userData.rasgo as number | undefined) ?? 1,
});

export function finishMaterial(
  from: MeshStandardMaterial,
  light: Light,
  head: Vector3,
  dyed = false,
  { sink = LEVEL, legs }: Layer = {},
) {
  const finish = FINISHES.indexOf(from.name);
  const lock = from.name === LOCK;
  const uCor2 = { value: new Color() };
  /** O avesso: uma cor e quanto dela vale. */
  const uForro = { value: new Vector4(0, 0, 0, 0) };
  const material = new MeshLambertMaterial({
    side: DoubleSide,
    color: from.color,
    transparent: from.transparent,
    depthWrite: !from.transparent,
    map: from.map,
    normalMap: from.normalMap,
    emissiveMap: from.emissiveMap,
    vertexColors: from.vertexColors,
    aoMap: from.aoMap,
    alphaToCoverage: lock,
  });
  if (from.emissiveMap) material.emissive.set('#ffffff');
  if (lock && from.map) {
    from.map.colorSpace = NoColorSpace; // tom, brilho e fim do fio, não cor
    from.map.wrapS = RepeatWrapping;
    from.map.needsUpdate = true;
  }
  const uniforms = {
    uCabeca: { value: head },
    uRasgo: worn(from),
    uCor2,
    uForro,
    uFundo: { value: sink },
    ...(legs && { uPernas: { value: legs } }),
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, light.uniforms, uniforms);
    shader.vertexShader = layered(shader.vertexShader, Boolean(legs))
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vLiso; uniform vec3 uCabeca;
        ${lock ? 'attribute vec3 _fio; varying vec3 vFio;' : ''}`,
      )
      .replace(
        '#include <skinnormal_vertex>',
        `vec3 redondo = normalize((position - uCabeca) * vec3(1.0, 0.55, 1.0));
        #include <skinnormal_vertex>
        #ifdef USE_SKINNING
          vLiso = normalize(normalMatrix * (skinMatrix * vec4(redondo, 0.0)).xyz);
          ${lock ? 'vFio = normalize(normalMatrix * (skinMatrix * vec4(_fio, 0.0)).xyz);' : ''}
        #endif`,
      )
      .replace('#include <project_vertex>', `#include <project_vertex>${lock ? LONG_HAIR : SINK}`);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n#define CLASSE ${String(finish)}
        varying vec3 vLiso; uniform vec3 uQuente, uFrio, uClaraoDe, uCor2; uniform vec4 uForro; uniform float uClarao;
        ${lock ? 'varying vec3 vFio; uniform float uRasgo;' : ''}`,
      )
      .replace('void main() {', `#include <shadowmask_pars_fragment>\n${SHADING}\nvoid main() {`)
      .replace('#include <map_fragment>', lock ? STRAND : dyed ? DYED : '#include <map_fragment>')
      .replace('#include <color_fragment>', lock || dyed ? '' : '#include <color_fragment>')
      .replace(
        '#include <opaque_fragment>',
        `vec3 orm = vec3(1.0, 0.5, 0.0);
        ${
          lock
            ? 'orm = vec3(vColor.a, fio.g, fio.r);'
            : dyed
              ? `orm = vec3(vColor.r, ${(ROUGH[from.name] ?? 0.7).toFixed(2)}, 0.0);`
              : '#ifdef USE_AOMAP\norm = texture2D(aoMap, vAoMapUv).rgb;\n#endif'
        }
        outgoingLight = pinta(diffuseColor.rgb, normal, normalize(vLiso), normalize(vViewPosition), directionalLights[0].direction, getShadowMask(), orm);
        if (uClarao > 0.0) {
          vec3 ate = uClaraoDe + vViewPosition;
          outgoingLight += diffuseColor.rgb * vec3(1.5, 0.95, 0.45) * uClarao * smoothstep(-0.1, 0.5, dot(normal, normalize(ate))) / (0.5 + 2.2 * dot(ate, ate));
        }
        #if CLASSE == 11
          diffuseColor.a = clamp(diffuseColor.a + 0.65 * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0) + 0.35 * dot(outgoingLight, vec3(0.33)), 0.0, 1.0);
        #endif
        #ifdef USE_EMISSIVEMAP
          outgoingLight += texture2D(emissiveMap, vEmissiveMapUv).rgb * 1.6;
        #endif
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () =>
    `alto-${String(finish)}-${String(dyed)}-${String(Boolean(legs))}`;
  material.userData.cor2 = uCor2.value;
  material.userData.forro = uForro.value;
  return material;
}

/** Contorno fino, na cor escurecida da própria peça. */
export function outlineMaterial(
  from: MeshStandardMaterial,
  dyed = false,
  { sink = LEVEL, legs }: Layer = {},
) {
  const lock = from.name === LOCK;
  const width = lock || from.name === 'pele' ? '0.00022' : '0.00040';
  const material = new MeshBasicMaterial({
    side: BackSide,
    color: from.color,
    map: from.map,
    vertexColors: from.vertexColors,
    alphaToCoverage: lock,
  });
  const uRasgo = worn(from);
  if (dyed) material.userData.ganho = PAINT_GAIN;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uRasgo,
      uFundo: { value: sink },
      ...(legs && { uPernas: { value: legs } }),
    });
    if (lock)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uRasgo;')
        .replace('#include <map_fragment>', STRAND);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '');
    shader.vertexShader = layered(shader.vertexShader, Boolean(legs)).replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec3 fora = normalize(normalMatrix * (skinMatrix * vec4(normal, 0.0)).xyz);
      float lente = projectionMatrix[1][1] / 6.1;
      mvPosition.xyz += fora * ${width} * -mvPosition.z / max(lente, 1.0);
      gl_Position = projectionMatrix * mvPosition;${lock ? LONG_HAIR : SINK}`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'outgoingLight = diffuseColor.rgb * vec3(0.16, 0.11, 0.14) + vec3(0.003, 0.002, 0.004);\n#include <opaque_fragment>',
    );
  };
  material.customProgramCacheKey = () =>
    `alto-contorno-${width}-${String(lock)}-${String(Boolean(legs))}`;
  return material;
}
