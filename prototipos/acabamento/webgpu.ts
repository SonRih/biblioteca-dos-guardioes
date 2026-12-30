/** Motor B: Three.js com WebGPURenderer e materiais em TSL. A mesma pintura de `webgl.ts`, nó por nó. */
import {
  BackSide,
  Color,
  CylinderGeometry,
  DetachedBindMode,
  DirectionalLight,
  DoubleSide,
  LightingModel,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  type MeshStandardMaterial,
  NodeMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  RenderPipeline,
  RenderTarget,
  Scene,
  SkinnedMesh,
  SphereGeometry,
  TextureLoader,
  Vector3,
  WebGPURenderer,
} from 'three/webgpu';
import {
  attribute,
  cameraViewMatrix,
  diffuseColor,
  float,
  max,
  mix,
  normalize,
  normalLocal,
  normalMap,
  normalView,
  pass,
  positionGeometry,
  positionLocal,
  positionView,
  positionViewDirection,
  pow,
  reflect,
  screenUV,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
  vertexColor,
  vertexStage,
  dot,
  length,
  modelViewMatrix,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import type { BoneData } from '../../src/features/characters/motor/corpo';
import type { MoveName } from '../../src/features/characters/motor/movimentos';
import { AMBIENTE, criaCorpo, type Enquadre, ENQUADRES, SOL, type Visual } from './palco';

/* Os nós de TSL não têm tipos úteis para encadear contas. */
/* eslint-disable @typescript-eslint/no-explicit-any */
type No = any;
const INTENSO = 3;

export async function criaWebGPU(
  tela: HTMLCanvasElement,
  dados: { ossos: BoneData[]; glb: (v: Visual) => Promise<ArrayBuffer> },
  reserva = false,
) {
  const renderer = new WebGPURenderer({
    canvas: tela,
    antialias: true,
    forceWebGL: reserva,
    powerPreference: 'high-performance',
  });
  await renderer.init();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const cena = new Scene();
  const camera = new PerspectiveCamera(18, 1, 2, 60);
  const sol = new DirectionalLight('#ffffff', INTENSO);
  sol.position
    .set(...SOL)
    .multiplyScalar(8)
    .add(new Vector3(0, 1.6, 0));
  sol.target.position.set(0, 1.6, 0);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, {
    left: -2.3,
    right: 2.3,
    top: 2.4,
    bottom: -2.4,
    near: 1,
    far: 16,
  });
  sol.shadow.bias = -0.0008;
  sol.shadow.normalBias = 0.02;
  cena.add(sol, sol.target);
  const uQuente: No = uniform(new Color());
  const uFrio: No = uniform(new Color());
  const uAlto: No = uniform(new Color());
  const uBaixo: No = uniform(new Color());

  const ceu = (r: No, rough: No): No => {
    const k = mix(0.05, 0.45, rough);
    let c: No = mix(
      vec3(0.05, 0.05, 0.09),
      vec3(0.5, 0.58, 0.8),
      smoothstep(k.negate(), k.add(0.25), r.y),
    );
    c = c.add(
      vec3(1.9, 1.75, 1.5).mul(
        smoothstep(
          float(0.8).sub(k.mul(0.4)),
          float(0.9).add(k.mul(0.3)),
          dot(r, normalize(vec3(-0.55, 0.55, 0.62))),
        ),
      ),
    );
    c = c.add(
      uFrio
        .mul(1.1)
        .mul(
          smoothstep(
            float(0.78).sub(k.mul(0.4)),
            float(0.95).add(k.mul(0.2)),
            dot(r, normalize(vec3(0.9, 0.15, 0.25))),
          ),
        ),
    );
    return c.add(uQuente.mul(0.1).mul(smoothstep(0.1, -0.7, r.y)));
  };
  class Anime extends LightingModel {
    constructor(
      private orm: No,
      private liso: No,
      private pele: number,
      private repouso: No,
      private pintura: boolean,
    ) {
      super();
    }
    override direct({ lightDirection, lightColor, reflectedLight }: No) {
      const tinta: No = diffuseColor.rgb;
      const sombra: No = lightColor.r.div(INTENSO).clamp(0, 1);
      if (this.pintura) {
        reflectedLight.directDiffuse.addAssign(
          tinta.mul(mix(vec3(0.72, 0.62, 0.74), vec3(1), sombra)),
        );
        return;
      }
      const n: No = normalView;
      const v: No = positionViewDirection;
      const l: No = lightDirection;
      const ao: No = this.orm.x;
      const rough: No = this.orm.y;
      const metal: No = this.orm.z;
      const pele = this.pele;
      const ndl: No = dot(mix(n, this.liso, pele * 0.75), l);
      const claro: No = smoothstep(0.1, 0.22, ndl.add(ao.sub(0.85).mul(0.45))).mul(sombra);
      const cheio: No = smoothstep(0.55, 0.7, ndl).mul(sombra);
      const frio: No = mix(vec3(0.4, 0.38, 0.62), vec3(0.74, 0.46, 0.5), pele);
      let cor: No = tinta
        .mul(mix(frio, vec3(0.96, 0.92, 0.9), claro))
        .add(tinta.mul(cheio).mul(0.34));
      const beira: No = claro.mul(float(1).sub(smoothstep(0.22, 0.36, ndl))).mul(sombra);
      cor = cor.add(tinta.mul(mix(vec3(0.05, 0, 0.04), vec3(0.3, 0.05, 0.02), pele)).mul(beira));
      cor = cor.mul(mix(vec3(0.62, 0.56, 0.7), vec3(1), smoothstep(0.15, 0.85, ao)));
      const esp = ceu(reflect(v.negate(), n), rough);
      const ferro = tinta
        .mul(
          esp
            .mul(mix(0.55, 1, claro))
            .mul(1.25)
            .add(0.16),
        )
        .mul(mix(0.45, 1, ao));
      cor = mix(cor, ferro, metal);
      const h: No = normalize(l.add(v));
      const s: No = pow(max(dot(n, h), 0), mix(220, 12, rough));
      cor = cor.add(
        tinta
          .mul(0.8)
          .add(0.25)
          .mul(smoothstep(0.35, 0.65, s))
          .mul(float(1).sub(rough))
          .mul(claro)
          .mul(ao)
          .mul(1 - pele)
          .mul(mix(0.55, 1.5, metal)),
      );
      if (!pele) {
        const cima: No = normalize(cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz);
        const t: No = dot(n, normalize(v.add(cima.mul(0.95)))).add(rough.sub(0.5).mul(0.5));
        const fio: No = this.repouso.y.greaterThan(2.86).and(metal.lessThan(0.1)).select(1, 0);
        cor = cor.add(
          tinta
            .mul(2.6)
            .add(vec3(0.03, 0.03, 0.05))
            .mul(smoothstep(0.955, 0.985, t))
            .mul(ao)
            .mul(mix(0.4, 1, claro))
            .mul(fio),
        );
      }
      const f: No = float(1).sub(max(dot(n, v), 0));
      const fio: No = smoothstep(0.55, 0.86, f).mul(smoothstep(0.2, 0.8, ao));
      const lados: No = uFrio
        .mul(smoothstep(0.05, 0.6, n.x))
        .mul(0.85)
        .add(
          uQuente
            .mul(smoothstep(0.05, 0.6, n.x.negate()))
            .mul(0.5)
            .mul(float(1).sub(claro.mul(0.6))),
        );
      cor = cor.add(
        fio
          .mul(lados)
          .mul(tinta.mul(0.9).add(0.3))
          .mul(pele ? 0.5 : 1),
      );
      reflectedLight.directDiffuse.addAssign(cor);
    }
  }
  class Traje extends NodeMaterial {
    modelo: LightingModel | null = null;
    override setupLightingModel() {
      return this.modelo as LightingModel;
    }
  }

  const fundo = new Mesh(
    new SphereGeometry(28, 32, 24),
    new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false }),
  );
  const q: No = screenUV.mul(vec2(2, -2)).add(vec2(-1, 1));
  (fundo.material as No).colorNode = mix(
    uAlto.mul(1.5),
    uBaixo,
    smoothstep(0, 1.05, length(q.mul(vec2(0.75, 0.9)).sub(vec2(0, 0.18)))),
  );
  fundo.renderOrder = -10;
  const piso = new Traje();
  piso.lights = true;
  piso.colorNode = vec3(...new Color('#2a2d3a').toArray());
  piso.modelo = new (class extends LightingModel {
    override direct({ lightColor, reflectedLight }: No) {
      reflectedLight.directDiffuse.addAssign(
        diffuseColor.rgb.mul(lightColor.r.div(INTENSO)).mul(0.57),
      );
    }
  })();
  const chao = new Mesh(new CylinderGeometry(1.5, 1.56, 0.07, 96), piso);
  chao.position.y = -0.03;
  chao.receiveShadow = true;
  const aro = new Mesh(
    new CylinderGeometry(1.525, 1.525, 0.016, 96, 1, true),
    new MeshBasicNodeMaterial(),
  );
  aro.position.y = -0.03;
  cena.add(fundo, chao, aro);

  const corpo = criaCorpo(dados.ossos);
  const loader = new GLTFLoader();
  // As texturas entram como imagem comum: a página hospedada recusa a leitura de `blob:` por fetch.
  loader.register((leitor) => {
    leitor.textureLoader = new TextureLoader(leitor.options.manager);
    return { name: 'texturas' };
  });
  const prontos = new Map<Visual, SkinnedMesh[]>();
  let atual: SkinnedMesh[] = [];

  function material(from: MeshStandardMaterial) {
    const pintura = from.name.startsWith('pintura');
    const pele = from.name.startsWith('pele');
    const m = new Traje();
    m.side = DoubleSide;
    m.lights = true;
    m.colorNode = from.map ? texture(from.map).rgb : vertexColor().rgb;
    if (from.normalMap) m.normalNode = normalMap(texture(from.normalMap));
    if (from.emissiveMap) (m as No).emissiveNode = null;
    const orm: No = from.aoMap
      ? texture(from.aoMap).rgb
      : vec3((attribute('color', 'vec4') as No).w, 0.62, 0);
    const liso: No = normalize(
      vertexStage(
        modelViewMatrix.mul(
          vec4(normalize(positionLocal.sub(vec3(0, 2.78, -0.02)).mul(vec3(1, 0.45, 1))), 0),
        ).xyz,
      ),
    );
    m.modelo = new Anime(orm, liso, pele ? 1 : 0, vertexStage(positionGeometry), pintura);
    if (from.emissiveMap) {
      const luz: No = texture(from.emissiveMap).rgb.mul(3.2);
      const base = m.modelo as No;
      base.indirect = (b: No) => b.context.reflectedLight.indirectDiffuse.addAssign(luz);
    }
    if (pintura) {
      m.polygonOffset = true;
      m.polygonOffsetFactor = -2;
    }
    return m;
  }
  const uLente: No = uniform(1);
  function linha(from: MeshStandardMaterial) {
    const m = new MeshBasicNodeMaterial({ side: BackSide });
    const tinta: No = from.map ? texture(from.map).rgb : vertexColor().rgb;
    m.colorNode = tinta.mul(vec3(0.2, 0.13, 0.18)).add(vec3(0.004, 0.002, 0.006));
    m.positionNode = (positionLocal as No).add(
      (normalLocal as No).normalize().mul(float(0.00052).mul(12).mul(uLente)),
    );
    return m;
  }

  async function abre(v: Visual) {
    const { scene } = await loader.parseAsync(await dados.glb(v), '');
    const malhas: SkinnedMesh[] = [];
    scene.traverse((o: No) => {
      if (!o.isSkinnedMesh) return;
      const from = o.material as MeshStandardMaterial;
      for (const t of [from.map, from.normalMap, from.aoMap, from.emissiveMap])
        if (t) t.anisotropy = 8;
      const poe = (m: NodeMaterial) => {
        const x = new SkinnedMesh(o.geometry, m);
        x.bindMode = DetachedBindMode;
        x.matrixAutoUpdate = false;
        x.bind(corpo.rig.skeleton as No, new Matrix4());
        x.frustumCulled = false;
        malhas.push(x);
        return x;
      };
      const x = poe(material(from));
      x.receiveShadow = true;
      x.castShadow = !from.name.startsWith('pintura');
      if (from.name.startsWith('pintura')) x.renderOrder = 1;
      else poe(linha(from));
    });
    return malhas;
  }

  const tubo = new RenderPipeline(renderer);
  const passo: No = pass(cena, camera, { samples: 4 });
  const imagem: No = passo.getTextureNode('output');
  tubo.outputNode = imagem.add(bloom(imagem, 0.3, 0.45, 1));

  let enq: Enquadre = ENQUADRES.corpo;
  const mira = () => {
    camera.fov = enq.fov;
    camera.position.set(enq.alvo[0], enq.alvo[1] + enq.longe * 0.045, enq.longe);
    camera.lookAt(...enq.alvo);
    camera.updateProjectionMatrix();
    const p = camera.projectionMatrix.elements[5] / 6.1;
    uLente.value = Math.min(p, 1) / Math.max(p, 1);
  };
  return {
    nome:
      reserva || !(renderer.backend as No).isWebGPUBackend
        ? 'Three.js TSL (reserva WebGL 2)'
        : 'Three.js WebGPU',
    renderer,
    async veste(v: Visual) {
      let m = prontos.get(v);
      if (!m) {
        m = await abre(v);
        prontos.set(v, m);
      }
      for (const x of atual) x.removeFromParent();
      cena.add(...m);
      atual = m;
      const a = AMBIENTE[v];
      uQuente.value.set(a.quente);
      uFrio.value.set(a.frio);
      uAlto.value.set(a.ceu);
      uBaixo.value.set(a.chao);
      (aro.material as MeshBasicNodeMaterial).color.set(a.quente).multiplyScalar(1.6);
    },
    enquadra(e: Enquadre) {
      enq = e;
      mira();
    },
    tamanho(w: number, h: number, dpr = 1) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      mira();
    },
    toca: (m: MoveName, t: number) => corpo.toca(m, t),
    quadro(t: number, giro: number, parado = false) {
      corpo.passo(t, giro, parado);
      tubo.render();
    },
    /** Sem tela (testes): lê a imagem direto da placa. */
    async le(w: number, h: number) {
      const alvo = new RenderTarget(w, h);
      renderer.setRenderTarget(alvo);
      tubo.render();
      const px = await renderer.readRenderTargetPixelsAsync(alvo, 0, 0, w, h);
      renderer.setRenderTarget(null);
      return px as Uint8Array;
    },
    solta() {
      renderer.dispose();
    },
  };
}
void positionView;
