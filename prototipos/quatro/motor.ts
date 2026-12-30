/** Os quatro protótipos no motor do app (Three.js com WebGL). Cada superfície responde à luz do seu jeito. */
import {
  BackSide,
  Color,
  CylinderGeometry,
  DetachedBindMode,
  DirectionalLight,
  DoubleSide,
  HalfFloatType,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SkinnedMesh,
  SphereGeometry,
  type Texture,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

import { type BoneData, createRig, type Rig } from '../../src/features/characters/motor/corpo';
import { type Ato, criaAtor, type Quem } from './atos';
import { PINTURA } from './pintura';

export interface Ficha {
  ossos: BoneData[];
  expressoes: string[];
  cabeca: [number, number, number];
  tam: number;
  alto: number;
  olho: number;
}
export type Vista = 'corpo' | 'busto' | 'rosto';
const SOL = new Vector3(-0.62, 0.62, 0.52).normalize();
const AMBIENTE: Record<
  Quem,
  { ceu: string; chao: string; quente: string; frio: string; alto: number }
> = {
  heroi: { ceu: '#56677e', chao: '#1b222e', quente: '#ffd9a0', frio: '#9cc4ff', alto: 1.8 },
  vilao: { ceu: '#4a4843', chao: '#141312', quente: '#e8c79a', frio: '#9fb4a8', alto: 2.05 },
  lutador: { ceu: '#7a4a3c', chao: '#241416', quente: '#ffc08a', frio: '#8fd0e0', alto: 1.62 },
  agente: { ceu: '#4b5a5e', chao: '#14191c', quente: '#fff0c0', frio: '#a8d8ff', alto: 1.6 },
};
const CLASSES = [
  'pano',
  'couro',
  'metal',
  'placa',
  'osso',
  'pele',
  'cabelo',
  'fibra',
  'traco',
  'olho',
  'luz',
];

interface Pronto {
  malhas: SkinnedMesh[];
  vivas: { malha: SkinnedMesh; onde: Record<string, number> }[];
  rig: Rig;
  ator: ReturnType<typeof criaAtor>;
  ficha: Ficha;
}

export function criaPalco(
  tela: HTMLCanvasElement,
  dados: { ficha: (q: Quem) => Promise<Ficha>; glb: (q: Quem) => Promise<ArrayBuffer> },
) {
  const renderer = new WebGLRenderer({
    canvas: tela,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const cena = new Scene();
  const camera = new PerspectiveCamera(18, 1, 2, 60);
  const sol = new DirectionalLight('#ffffff', 3);
  sol.position
    .copy(SOL)
    .multiplyScalar(9)
    .add(new Vector3(0, 1.8, 0));
  sol.target.position.set(0, 1.8, 0);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, {
    left: -2.6,
    right: 2.6,
    top: 2.7,
    bottom: -2.7,
    near: 1,
    far: 18,
  });
  sol.shadow.bias = -0.0007;
  sol.shadow.normalBias = 0.018;
  sol.shadow.radius = 1.8;
  cena.add(sol, sol.target);

  const luz = {
    uQuente: { value: new Color() },
    uFrio: { value: new Color() },
    uAlto: { value: new Color() },
    uBaixo: { value: new Color() },
  };
  const fundo = new Mesh(
    new SphereGeometry(28, 32, 24),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: luz,
      vertexShader:
        'varying vec4 vP; void main(){ vP = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = vP; }',
      fragmentShader: `uniform vec3 uAlto, uBaixo; varying vec4 vP; void main(){ vec2 q = vP.xy / vP.w;
        float d = length(q * vec2(0.62, 0.80) - vec2(0.05, 0.16)); gl_FragColor = vec4(mix(uAlto, uBaixo, smoothstep(0.0, 1.0, d)), 1.0); }`,
    }),
  );
  fundo.renderOrder = -10;
  const chao = new Mesh(
    new CylinderGeometry(6, 6, 0.02, 96),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: luz,
      vertexShader:
        'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader:
        'uniform vec3 uBaixo; varying vec3 vW; void main(){ float d = length(vW.xz * vec2(1.0, 1.15)); gl_FragColor = vec4(uBaixo * 0.16, 0.80 * smoothstep(1.35, 0.15, d)); }',
    }),
  );
  chao.position.y = 0;
  chao.renderOrder = -8;
  const sombra = new Mesh(
    new CylinderGeometry(4.5, 4.5, 0.001, 64),
    new MeshLambertMaterial({ transparent: true, depthWrite: false }),
  );
  sombra.position.y = 0.012;
  sombra.renderOrder = -7;
  sombra.receiveShadow = true;
  (sombra.material as MeshLambertMaterial).onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', '#include <shadowmask_pars_fragment>\nvoid main() {')
      .replace(
        '#include <opaque_fragment>',
        'gl_FragColor = vec4(0.004, 0.004, 0.008, (1.0 - getShadowMask()) * 0.62);',
      );
  };
  cena.add(fundo, chao, sombra);

  function material(from: MeshStandardMaterial, ficha: Ficha) {
    const classe = CLASSES.indexOf(from.name === 'pelo' ? 'cabelo' : from.name);
    const m = new MeshLambertMaterial({
      side: DoubleSide,
      map: from.map,
      normalMap: from.normalMap,
      emissiveMap: from.emissiveMap,
      vertexColors: from.vertexColors,
      aoMap: from.aoMap,
    });
    if (from.emissiveMap) m.emissive.set('#ffffff');
    const uCabeca = { value: new Vector3(...ficha.cabeca) };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, luz, { uCabeca });
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vLiso, vRepouso; uniform vec3 uCabeca;',
        )
        .replace(
          '#include <skinnormal_vertex>',
          `vec3 redondo = normalize((position - uCabeca) * vec3(1.0, 0.55, 1.0));
          #include <skinnormal_vertex>
          #ifdef USE_SKINNING
            vLiso = normalize(normalMatrix * (skinMatrix * vec4(redondo, 0.0)).xyz);
          #endif
          vRepouso = position - uCabeca;`,
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n#define CLASSE ${classe}\nvarying vec3 vLiso, vRepouso; uniform vec3 uQuente, uFrio;`,
        )
        .replace('void main() {', `#include <shadowmask_pars_fragment>\n${PINTURA}\nvoid main() {`)
        .replace(
          '#include <opaque_fragment>',
          `vec3 orm = vec3(1.0, 0.5, 0.0);
          #ifdef USE_AOMAP
            orm = texture2D(aoMap, vAoMapUv).rgb;
          #endif
          outgoingLight = pinta(diffuseColor.rgb, normal, normalize(vLiso), normalize(vViewPosition), directionalLights[0].direction, getShadowMask(), orm);
          #ifdef USE_EMISSIVEMAP
            outgoingLight += texture2D(emissiveMap, vEmissiveMapUv).rgb * 1.6;
          #endif
          #include <opaque_fragment>`,
        );
    };
    m.customProgramCacheKey = () => `quatro${classe}`;
    return m;
  }
  /** Contorno fino, na cor escurecida da própria peça. */
  function linha(map: Texture | null, fina: boolean) {
    const m = new MeshBasicMaterial({ side: BackSide, map });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec3 fora = normalize(normalMatrix * (skinMatrix * vec4(normal, 0.0)).xyz);
        float lente = projectionMatrix[1][1] / 6.1;
        mvPosition.xyz += fora * ${fina ? '0.00022' : '0.00040'} * -mvPosition.z / max(lente, 1.0);
        gl_Position = projectionMatrix * mvPosition;`,
      );
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight = diffuseColor.rgb * vec3(0.16, 0.11, 0.14) + vec3(0.003, 0.002, 0.004);\n#include <opaque_fragment>',
      );
    };
    m.customProgramCacheKey = () => `linha${fina}`;
    return m;
  }

  const loader = new GLTFLoader();
  loader.register((leitor) => {
    leitor.textureLoader = new TextureLoader(leitor.options.manager);
    return { name: 'texturas' };
  });
  const prontos = new Map<Quem, Pronto>();
  let atual: Pronto | null = null;

  async function abre(q: Quem): Promise<Pronto> {
    const [ficha, buf] = await Promise.all([dados.ficha(q), dados.glb(q)]);
    const { scene } = await loader.parseAsync(buf, '');
    const rig = createRig(ficha.ossos);
    const malhas: SkinnedMesh[] = [];
    const vivas: Pronto['vivas'] = [];
    scene.traverse((o) => {
      if (!(o instanceof SkinnedMesh)) return;
      const from = o.material as MeshStandardMaterial;
      for (const t of [from.map, from.normalMap, from.aoMap, from.emissiveMap])
        if (t) t.anisotropy = 8;
      const poe = (m: MeshLambertMaterial | MeshBasicMaterial) => {
        const x = new SkinnedMesh(o.geometry, m);
        x.bindMode = DetachedBindMode;
        x.matrixAutoUpdate = false;
        x.bind(rig.skeleton, new Matrix4());
        x.frustumCulled = false;
        malhas.push(x);
        if (o.morphTargetDictionary) {
          x.morphTargetDictionary = o.morphTargetDictionary;
          x.morphTargetInfluences = Object.values(o.morphTargetDictionary).map(() => 0);
          vivas.push({ malha: x, onde: o.morphTargetDictionary });
        }
        return x;
      };
      const x = poe(material(from, ficha));
      const rosto = ['olho', 'traco'].includes(from.name);
      x.receiveShadow = true;
      x.castShadow = !rosto;
      if (!rosto)
        poe(
          linha(from.map, from.name === 'pele' || from.name === 'pelo' || from.name === 'cabelo'),
        );
    });
    return { malhas, vivas, rig, ator: criaAtor(q), ficha };
  }

  const alvo = new WebGLRenderTarget(4, 4, { samples: 4, type: HalfFloatType });
  const composer = new EffectComposer(renderer, alvo);
  composer.addPass(new RenderPass(cena, camera));
  composer.addPass(new UnrealBloomPass(new Vector2(4, 4), 0.12, 0.4, 1.15));
  composer.addPass(new OutputPass());

  let vista: Vista = 'corpo';
  let antes = 0;
  let folga = 1;
  /** O busto e o rosto seguem a cabeça: há quem ande curvado. */
  const foco = new Vector3(0, 1.8, 0);
  const osso = new Vector3();
  const mira = (jaE = true) => {
    if (!atual) return;
    const { alto, olho, ossos, cabeca } = atual.ficha;
    const i = ossos.findIndex(({ n }) => n === 'head');
    const [, tamanho] =
      vista === 'corpo'
        ? [AMBIENTE[quem].alto, alto * folga]
        : vista === 'busto'
          ? [olho - 0.3, 1.75]
          : [olho - 0.02, 0.8];
    osso
      .set(cabeca[0], vista === 'busto' ? olho - 0.24 : olho - 0.02, 0)
      .applyMatrix4(atual.rig.skeleton.bones[i]!.matrixWorld);
    if (vista === 'corpo') osso.set(0, AMBIENTE[quem].alto, 0);
    if (jaE) foco.copy(osso);
    else foco.lerp(osso, 0.12);
    const longe = 13;
    camera.fov = (Math.atan(tamanho / 2 / longe) * 360) / Math.PI;
    if (camera.aspect < 0.72 && vista === 'corpo') camera.fov *= 0.72 / camera.aspect;
    camera.position.set(foco.x, foco.y + longe * (vista === 'corpo' ? 0.015 : 0.0), longe);
    camera.lookAt(foco);
    camera.updateProjectionMatrix();
  };
  let quem: Quem = 'heroi';
  return {
    renderer,
    camera,
    async veste(q: Quem) {
      let p = prontos.get(q);
      if (!p) {
        p = await abre(q);
        prontos.set(q, p);
      }
      if (atual) for (const x of atual.malhas) x.removeFromParent();
      cena.add(...p.malhas);
      atual = p;
      quem = q;
      folga = { heroi: 1.16, vilao: 1.38, lutador: 1.22, agente: 1.16 }[q];
      const a = AMBIENTE[q];
      luz.uQuente.value.set(a.quente);
      luz.uFrio.value.set(a.frio);
      luz.uAlto.value.set(a.ceu);
      luz.uBaixo.value.set(a.chao);
      mira();
    },
    ve(v: Vista) {
      vista = v;
      mira();
    },
    tamanho(w: number, h: number, dpr = 1) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
      camera.aspect = w / h;
      mira();
    },
    toca(a: Ato, t: number) {
      atual?.ator.toca(a, t);
    },
    quadro(t: number, giro: number, parado = false) {
      if (!atual) return;
      const { pose, rosto } = atual.ator.cena(t);
      if (parado) atual.rig.settle(pose, giro);
      else atual.rig.pose(pose, giro, Math.min(Math.max(t - antes, 0), 0.05), [0.01, -0.03]);
      antes = t;
      for (const { malha, onde } of atual.vivas)
        for (const [n, i] of Object.entries(onde))
          malha.morphTargetInfluences![i] = (rosto as Record<string, number>)[n] ?? 0;
      mira(parado);
      composer.render();
    },
    conta: () => ({ ...renderer.info.memory }),
    solta() {
      renderer.dispose();
    },
  };
}
