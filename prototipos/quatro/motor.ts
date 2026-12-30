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
  type Object3D,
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

import { type BoneData, createRig } from '../../src/features/characters/motor/corpo';
import { type Ato, type Ator, type Cena, criaAtor, type Figurino, type Quem } from './atos';
import { type Arma, type Biblioteca, criaClipes } from './clipes';
import { criaEfeitos } from './efeitos';
import { PINTURA } from './pintura';

export interface Ficha {
  ossos: BoneData[];
  expressoes: string[];
  armas?: Record<string, Arma>;
  cabeca: [number, number, number];
  tam: number;
  alto: number;
  olho: number;
}
export type Vista = 'corpo' | 'busto' | 'rosto';
const SOL = new Vector3(-0.62, 0.62, 0.52).normalize();
/** `rastro` é a cor do corte; `centro` e `folga` enquadram o corpo inteiro. */
const AMBIENTE: Record<
  Figurino,
  { ceu: string; chao: string; quente: string; frio: string; rastro: string }
> = {
  heroi: { ceu: '#56677e', chao: '#1b222e', quente: '#ffd9a0', frio: '#9cc4ff', rastro: '#ffc766' },
  vilao: { ceu: '#4a4843', chao: '#141312', quente: '#e8c79a', frio: '#9fb4a8', rastro: '#8fae9b' },
  lutador: {
    ceu: '#7a4a3c',
    chao: '#241416',
    quente: '#ffc08a',
    frio: '#8fd0e0',
    rastro: '#58c8ea',
  },
  agente: {
    ceu: '#4b5a5e',
    chao: '#14191c',
    quente: '#fff0c0',
    frio: '#a8d8ff',
    rastro: '#ffffff',
  },
  amostra: {
    ceu: '#5d6472',
    chao: '#1d1f27',
    quente: '#ffe0b8',
    frio: '#b4ccff',
    rastro: '#58c8ea',
  },
};
const CENTRO: Record<Quem, number> = { heroi: 1.8, vilao: 1.95, lutador: 1.62, agente: 1.6 };
const FOLGA: Record<Quem, number> = { heroi: 1.18, vilao: 1.42, lutador: 1.24, agente: 1.18 };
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

/** Uma figura pronta para o palco, venha de onde vier. */
export interface Figura {
  objetos: Object3D[];
  ator: Ator;
  alto: number;
  centro: number;
  folga: number;
  cabeca: (p: Vector3) => Vector3;
  /** Onde está a mão (`wrist.L`, `wrist.R`). */
  ponto: (osso: string, p: Vector3) => Vector3;
  /** Do meio à ponta da arma, e a boca do cano com a direção do tiro. */
  laminas: { corte?: [Vector3, Vector3]; cano?: [Vector3, Vector3] } | null;
  arma?: (p: Vector3) => Vector3;
  move: (cena: Cena, giro: number, passo: number, parado: boolean) => void;
}

export function criaPalco(
  tela: HTMLCanvasElement,
  dados: {
    ficha: (q: Quem) => Promise<Ficha>;
    glb: (q: Figurino) => Promise<ArrayBuffer>;
    movimentos: () => Promise<Biblioteca>;
    amostra: () => Promise<typeof import('./amostra')>;
  },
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
    uClarao: { value: 0 },
    uClaraoDe: { value: new Vector3() },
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
          `#include <common>\n#define CLASSE ${classe}\nvarying vec3 vLiso, vRepouso; uniform vec3 uQuente, uFrio, uClaraoDe; uniform float uClarao;`,
        )
        .replace('void main() {', `#include <shadowmask_pars_fragment>\n${PINTURA}\nvoid main() {`)
        .replace(
          '#include <opaque_fragment>',
          `vec3 orm = vec3(1.0, 0.5, 0.0);
          #ifdef USE_AOMAP
            orm = texture2D(aoMap, vAoMapUv).rgb;
          #endif
          outgoingLight = pinta(diffuseColor.rgb, normal, normalize(vLiso), normalize(vViewPosition), directionalLights[0].direction, getShadowMask(), orm);
          if (uClarao > 0.0) {
            vec3 ate = uClaraoDe + vViewPosition;
            outgoingLight += diffuseColor.rgb * vec3(1.5, 0.95, 0.45) * uClarao * smoothstep(-0.1, 0.5, dot(normal, normalize(ate))) / (0.5 + 2.2 * dot(ate, ate));
          }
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
  const prontos = new Map<Figurino, Figura>();
  const efeitos = criaEfeitos(cena);
  let atual: Figura | null = null;
  let movimentos: Promise<Biblioteca> | null = null;

  async function abre(q: Figurino): Promise<Figura> {
    movimentos ??= dados.movimentos();
    if (q === 'amostra') {
      const [{ abreAmostra }, buf, bib] = await Promise.all([
        dados.amostra(),
        dados.glb(q),
        movimentos,
      ]);
      return abreAmostra(buf, bib);
    }
    const [ficha, buf, bib] = await Promise.all([dados.ficha(q), dados.glb(q), movimentos]);
    const { scene } = await loader.parseAsync(buf, '');
    const rig = createRig(ficha.ossos);
    const malhas: SkinnedMesh[] = [];
    const vivas: { malha: SkinnedMesh; onde: Record<string, number> }[] = [];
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
    const indice = new Map(ficha.ossos.map(({ n }, i) => [n, i]));
    const no = (osso: string, p: Vector3) =>
      p.applyMatrix4(rig.skeleton.bones[indice.get(osso)!]!.matrixWorld);
    const onde = (osso: string) => new Vector3(...ficha.ossos[indice.get(osso)!]!.at);
    // A arma como foi modelada: `cima` é o rumo da lâmina, `frente` o do cano.
    const arma = ficha.armas?.['arma.R'];
    let laminas: Figura['laminas'] = null;
    if (arma) {
      const punho = onde('arma.R');
      const cima = new Vector3(...arma.cima);
      const frente = new Vector3(...arma.frente);
      const lado = new Vector3(1, 0, 0).addScaledVector(cima, -cima.x).normalize();
      const em = (l: number, w = 0) =>
        punho.clone().addScaledVector(cima, l).addScaledVector(lado, w);
      laminas = {
        heroi: { corte: [em(0.55), em(1.66)] as [Vector3, Vector3] },
        vilao: { corte: [em(1.62, -0.35), em(1.3, -1.36)] as [Vector3, Vector3] },
        agente: {
          cano: [
            punho.clone().addScaledVector(cima, 0.115).addScaledVector(frente, 0.66),
            frente,
          ] as [Vector3, Vector3],
        },
        lutador: {},
      }[q];
    }
    const cabeca = onde('head');
    return {
      objetos: malhas,
      ator: criaAtor(q, criaClipes(bib, ficha.ossos, ficha.armas)),
      alto: ficha.alto,
      centro: CENTRO[q],
      folga: FOLGA[q],
      laminas,
      arma: (p) => no('arma.R', p),
      ponto: (osso, p) => no(osso, p.copy(onde(osso.replace('wrist', 'finger3-1')))),
      cabeca: (p) => no('head', p.set(cabeca.x, ficha.olho - 0.02, cabeca.z)),
      move({ quadro, garra, rosto }, giro, passo, parado) {
        for (let i = 0; i < (parado ? 120 : 1); i += 1)
          rig.play(quadro, giro, parado ? 0.033 : passo, [0.01, -0.03], garra);
        for (const { malha, onde: o } of vivas)
          for (const [n, i] of Object.entries(o))
            malha.morphTargetInfluences![i] = (rosto as Record<string, number>)[n] ?? 0;
      },
    };
  }

  const alvo = new WebGLRenderTarget(4, 4, { samples: 4, type: HalfFloatType });
  const composer = new EffectComposer(renderer, alvo);
  composer.addPass(new RenderPass(cena, camera));
  composer.addPass(new UnrealBloomPass(new Vector2(4, 4), 0.12, 0.4, 1.15));
  composer.addPass(new OutputPass());

  let vista: Vista = 'corpo';
  let quem: Figurino = 'heroi';
  let antes = 0;
  let zoom = 1;
  let vira = 0;
  /** O busto e o rosto seguem a cabeça; o corpo inteiro abre um pouco quando há golpe. */
  const foco = new Vector3(0, 1.8, 0);
  const olho = new Vector3();
  const mira = (jaE: boolean, agindo = false) => {
    if (!atual) return;
    const { alto, folga, centro } = atual;
    let tamanho = vista === 'busto' ? 1.75 : 0.8;
    atual.cabeca(olho);
    if (vista === 'busto') olho.y -= 0.22;
    if (vista === 'corpo') {
      zoom += ((agindo ? 1.16 : 1) - zoom) * (jaE ? 1 : 0.06);
      tamanho = alto * folga * zoom;
      olho.set(olho.x * 0.35, centro, 0);
    }
    if (jaE) foco.copy(olho);
    else foco.lerp(olho, 0.12);
    const longe = 13;
    camera.fov = (Math.atan(tamanho / 2 / longe) * 360) / Math.PI;
    if (camera.aspect < 0.72 && vista === 'corpo') camera.fov *= 0.72 / camera.aspect;
    camera.position.set(foco.x, foco.y + longe * (vista === 'corpo' ? 0.03 : 0.0), longe);
    camera.lookAt(foco);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  };
  const [p1, p2] = [new Vector3(), new Vector3()];
  function acontece({ efeitos: novos, rastro }: Cena, t: number) {
    if (!atual) return;
    const { laminas, arma, ponto } = atual;
    if (rastro && laminas?.corte && arma)
      efeitos.lamina(arma(p1.copy(laminas.corte[0])), arma(p2.copy(laminas.corte[1])), t);
    for (const e of novos) {
      if (e === 'tiro' && laminas?.cano && arma) {
        const [boca, rumo] = laminas.cano;
        arma(p1.copy(boca));
        arma(p2.copy(boca).add(rumo));
        efeitos.tiro(p1, p2.clone().sub(p1).normalize(), t);
      } else if (e === 'poeira') {
        ponto('wrist.R', p1);
        efeitos.poeira(p2.set(0, 0, 0), t);
      } else if (e === 'impactoD' || e === 'impactoE') {
        ponto(e === 'impactoD' ? 'wrist.R' : 'wrist.L', p1);
        efeitos.impacto(p1, t, AMBIENTE[quem].rastro, e === 'impactoD' ? 1.35 : 0.9);
      }
    }
  }
  return {
    renderer,
    camera,
    async veste(q: Figurino) {
      let p = prontos.get(q);
      if (!p) {
        p = await abre(q);
        prontos.set(q, p);
      }
      if (atual) for (const x of atual.objetos) x.removeFromParent();
      efeitos.limpa();
      cena.add(...p.objetos);
      atual = p;
      quem = q;
      const a = AMBIENTE[q];
      luz.uQuente.value.set(a.quente);
      luz.uFrio.value.set(a.frio);
      luz.uAlto.value.set(a.ceu);
      luz.uBaixo.value.set(a.chao);
      efeitos.cor(a.rastro);
      mira(true);
    },
    ve(v: Vista) {
      vista = v;
    },
    tamanho(w: number, h: number, dpr = 1) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
      camera.aspect = w / h;
    },
    toca(a: Ato, t: number) {
      atual?.ator.toca(a, t);
    },
    /** `desenha` falso só avança o movimento, sem gastar com a imagem. */
    quadro(t: number, giro: number, parado = false, desenha = true) {
      if (!atual) return;
      const agora = atual.ator.cena(t);
      const passo = Math.min(Math.max(t - antes, 0), 0.05);
      antes = t;
      vira = parado ? 0 : agora.vira;
      atual.move(agora, giro + vira, passo, parado);
      acontece(agora, t);
      mira(parado, agora.agindo);
      efeitos.quadro(t);
      luz.uClarao.value = efeitos.luz(t, luz.uClaraoDe.value, camera);
      if (desenha) composer.render();
    },
    conta: () => ({ ...renderer.info.memory }),
    solta() {
      renderer.dispose();
    },
  };
}
