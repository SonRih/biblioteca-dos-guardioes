/** Motor A: Three.js com WebGL (o do app), com o acabamento novo. */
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
  NoToneMapping,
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

import type { BoneData } from '../../src/features/characters/motor/corpo';
import type { MoveName } from '../../src/features/characters/motor/movimentos';
import { criaFogo } from './fogo';
import { AMBIENTE, criaCorpo, type Enquadre, ENQUADRES, SOL, type Visual } from './palco';
import { ANIME } from './pintura';

export async function criaWebGL(
  tela: HTMLCanvasElement,
  dados: { ossos: BoneData[]; glb: (v: Visual) => Promise<ArrayBuffer> },
) {
  const renderer = new WebGLRenderer({
    canvas: tela,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.toneMapping = NoToneMapping;
  const cena = new Scene();
  const camera = new PerspectiveCamera(18, 1, 2, 60);
  const sol = new DirectionalLight('#ffffff', 3);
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
  sol.shadow.radius = 1.6;
  cena.add(sol, sol.target);

  const luz = {
    uQuente: { value: new Color() },
    uFrio: { value: new Color() },
    uAlto: { value: new Color() },
    uBaixo: { value: new Color() },
    uTempo: { value: 0 },
  };
  const fundo = new Mesh(
    new SphereGeometry(28, 32, 24),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: luz,
      vertexShader:
        'varying vec4 vP; void main(){ vP = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = vP; }',
      fragmentShader: `uniform vec3 uAlto, uBaixo, uQuente; varying vec4 vP;
        void main(){ vec2 q = vP.xy / vP.w; float d = length(q * vec2(0.75, 0.9) - vec2(0.0, 0.18));
          vec3 c = mix(uAlto * 1.5, uBaixo, smoothstep(0.0, 1.05, d));
          c += uQuente * 0.02 * smoothstep(0.6, 0.0, abs(q.y + 0.75));
          gl_FragColor = vec4(c, 1.0); }`,
    }),
  );
  fundo.renderOrder = -10;
  cena.add(fundo);
  const chao = new Mesh(
    new CylinderGeometry(1.5, 1.56, 0.07, 96),
    new MeshLambertMaterial({ color: '#2a2d3a' }),
  );
  chao.position.y = -0.03;
  chao.receiveShadow = true;
  const aro = new Mesh(
    new CylinderGeometry(1.525, 1.525, 0.016, 96, 1, true),
    new MeshBasicMaterial({ color: '#ffffff' }),
  );
  aro.position.y = -0.03;
  cena.add(chao, aro);

  const corpo = criaCorpo(dados.ossos);
  const fogo = criaFogo(luz.uTempo, '#ff5a1c');
  const mao = dados.ossos.findIndex(({ n }) => n === 'wrist.R');
  const tamanhoReal = new Vector2();
  const loader = new GLTFLoader();
  // As texturas entram como imagem comum: a página hospedada recusa a leitura de `blob:` por fetch.
  loader.register((leitor) => {
    leitor.textureLoader = new TextureLoader(leitor.options.manager);
    return { name: 'texturas' };
  });
  const prontos = new Map<Visual, (Mesh | SkinnedMesh)[]>();
  let atual: (Mesh | SkinnedMesh)[] = [];

  function material(from: MeshStandardMaterial, nome: string) {
    const pintura = nome.startsWith('pintura');
    const pele = nome.startsWith('pele');
    const m = new MeshLambertMaterial({
      side: DoubleSide,
      map: from.map,
      normalMap: from.normalMap,
      emissiveMap: from.emissiveMap,
      vertexColors: from.vertexColors,
      aoMap: from.aoMap,
    });
    if (from.emissiveMap) m.emissive.set('#ffffff');
    if (pintura) {
      m.polygonOffset = true;
      m.polygonOffsetFactor = -2;
    }
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, luz);
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vLiso, vRepouso; varying float vSombra;',
        )
        .replace(
          '#include <skinnormal_vertex>',
          `vec3 redondo = normalize((position - vec3(0.0, 2.78, -0.02)) * vec3(1.0, 0.45, 1.0));
          #include <skinnormal_vertex>
          #ifdef USE_SKINNING
            vLiso = normalize(normalMatrix * (skinMatrix * vec4(redondo, 0.0)).xyz);
          #endif
          vRepouso = position;
          vSombra = 1.0;
          #ifdef USE_COLOR_ALPHA
            vSombra = color.a;
          #endif`,
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vLiso, vRepouso; varying float vSombra; uniform vec3 uQuente, uFrio;',
        )
        .replace('void main() {', `#include <shadowmask_pars_fragment>\n${ANIME}\nvoid main() {`)
        .replace(
          '#include <color_fragment>',
          `#ifdef USE_COLOR_ALPHA\n diffuseColor.rgb *= vColor.rgb;\n#elif defined(USE_COLOR)\n diffuseColor.rgb *= vColor;\n#endif`,
        )
        .replace(
          '#include <opaque_fragment>',
          `vec3 olho = normalize(vViewPosition);
          vec3 orm = vec3(vSombra, 0.62, 0.0);
          #ifdef USE_AOMAP
            orm = texture2D(aoMap, vAoMapUv).rgb;
          #endif
          vec3 paraSol = directionalLights[0].direction;
          float sombra = getShadowMask();
          outgoingLight = ${
            pintura
              ? 'diffuseColor.rgb * mix(vec3(0.72, 0.62, 0.74), vec3(1.0), sombra)'
              : `anime(diffuseColor.rgb, normal, normalize(vLiso), olho, paraSol, sombra, orm, ${pele ? '1.0' : '0.0'})`
          };
          #ifdef USE_EMISSIVEMAP
            outgoingLight += texture2D(emissiveMap, vEmissiveMapUv).rgb * 3.2;
          #endif
          #include <opaque_fragment>`,
        );
    };
    m.customProgramCacheKey = () => (pintura ? 'pintura' : pele ? 'pele' : 'traje');
    return m;
  }
  /** Contorno: a malha do avesso, um fio maior, na cor da própria peça escurecida. */
  function linha(map: Texture | null, cores: boolean) {
    const m = new MeshBasicMaterial({ side: BackSide, map, vertexColors: cores });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec3 fora = normalize(normalMatrix * (skinMatrix * vec4(normal, 0.0)).xyz);
        mvPosition.xyz += fora * 0.00052 * -mvPosition.z * clamp(projectionMatrix[1][1] / 6.1, 0.0, 1.0) / max(projectionMatrix[1][1] / 6.1, 1.0);
        gl_Position = projectionMatrix * mvPosition;`,
      );
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight = diffuseColor.rgb * vec3(0.20, 0.13, 0.18) + vec3(0.004, 0.002, 0.006);\n#include <opaque_fragment>',
      );
    };
    m.customProgramCacheKey = () => 'linha';
    return m;
  }

  async function abre(v: Visual) {
    const { scene } = await loader.parseAsync(await dados.glb(v), '');
    const malhas: SkinnedMesh[] = [];
    scene.traverse((o) => {
      if (!(o instanceof SkinnedMesh)) return;
      const from = o.material as MeshStandardMaterial;
      const nome = from.name;
      for (const t of [from.map, from.normalMap, from.aoMap, from.emissiveMap])
        if (t) t.anisotropy = 8;
      const poe = (m: MeshLambertMaterial | MeshBasicMaterial) => {
        const x = new SkinnedMesh(o.geometry, m);
        x.bindMode = DetachedBindMode;
        x.matrixAutoUpdate = false;
        x.bind(corpo.rig.skeleton, new Matrix4());
        x.frustumCulled = false;
        malhas.push(x);
        return x;
      };
      const x = poe(material(from, nome));
      x.receiveShadow = true;
      x.castShadow = !nome.startsWith('pintura');
      if (nome.startsWith('pintura')) x.renderOrder = 1;
      else poe(linha(from.map, from.vertexColors));
    });
    return malhas;
  }

  const alvo = new WebGLRenderTarget(4, 4, { samples: 4, type: HalfFloatType });
  const composer = new EffectComposer(renderer, alvo);
  composer.addPass(new RenderPass(cena, camera));
  const flor = new UnrealBloomPass(new Vector2(4, 4), 0.3, 0.45, 1.0);
  composer.addPass(flor);
  composer.addPass(new OutputPass());

  cena.add(...fogo.itens);

  let acende = true;
  let enq: Enquadre = ENQUADRES.corpo;
  const mira = () => {
    camera.fov = enq.fov;
    camera.position.set(enq.alvo[0], enq.alvo[1] + enq.longe * 0.045, enq.longe);
    camera.lookAt(...enq.alvo);
    camera.updateProjectionMatrix();
  };
  return {
    nome: 'Three.js WebGL',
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
      for (const x of fogo.itens) x.visible = v === 'eclipse' && acende;
      const a = AMBIENTE[v];
      luz.uQuente.value.set(a.quente);
      luz.uFrio.value.set(a.frio);
      luz.uAlto.value.set(a.ceu);
      luz.uBaixo.value.set(a.chao);
      (aro.material as MeshBasicMaterial).color.set(a.quente).multiplyScalar(1.6);
    },
    /** Na comparação de motores o fogo fica de fora: só este o tem. */
    semFogo() {
      acende = false;
    },
    enquadra(e: Enquadre) {
      enq = e;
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
    toca: (m: MoveName, t: number) => corpo.toca(m, t),
    quadro(t: number, giro: number, parado = false) {
      luz.uTempo.value = t;
      corpo.passo(t, giro, parado);
      fogo.segue(
        corpo.rig.skeleton.bones[mao]!.matrixWorld,
        camera,
        renderer.getDrawingBufferSize(tamanhoReal).y,
      );
      composer.render();
    },
    solta() {
      renderer.dispose();
    },
  };
}
