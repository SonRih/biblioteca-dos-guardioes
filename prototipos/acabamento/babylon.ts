/** Motor C: Babylon.js com a mesma pintura, injetada no material padrão dele. */
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import '@babylonjs/core/Rendering/outlineRenderer';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
// Tudo que o motor buscaria aos poucos entra já: num arquivo só, a ordem importa.
import '@babylonjs/core/Bones/bone';
import '@babylonjs/core/Bones/skeleton';
import '@babylonjs/core/Meshes/instancedMesh';
import '@babylonjs/core/Materials/PBR/pbrMaterial';
import '@babylonjs/core/Materials/PBR/openpbrMaterial';
import '@babylonjs/core/Materials/Textures/Loaders/envTextureLoader';
import '@babylonjs/loaders/glTF/2.0';

import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Engine } from '@babylonjs/core/Engines/engine';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { Scene } from '@babylonjs/core/scene';
import { CustomMaterial } from '@babylonjs/materials/custom/customMaterial';
import { Color, Matrix4, Quaternion as Q, Vector3 as V } from 'three';

import type { BoneData } from '../../src/features/characters/motor/corpo';
import type { MoveName } from '../../src/features/characters/motor/movimentos';
import { AMBIENTE, criaCorpo, type Enquadre, ENQUADRES, SOL, type Visual } from './palco';
import { ANIME } from './pintura';

const cor3 = (hex: string, k = 1) => {
  const c = new Color(hex).multiplyScalar(k); // linear, como nos outros dois
  return new Color3(c.r, c.g, c.b);
};

export async function criaBabylon(
  tela: HTMLCanvasElement,
  dados: { ossos: BoneData[]; glb: (v: Visual) => Promise<ArrayBuffer> },
) {
  const engine = new Engine(tela, true, { preserveDrawingBuffer: true, stencil: true });
  const cena = new Scene(engine);
  cena.useRightHandedSystem = true;
  const camera = new FreeCamera('c', new Vector3(0, 2, 12), cena);
  camera.minZ = 2;
  camera.maxZ = 60;
  const sol = new DirectionalLight('sol', new Vector3(-SOL[0], -SOL[1], -SOL[2]), cena);
  sol.position = new Vector3(SOL[0] * 8, SOL[1] * 8 + 1.6, SOL[2] * 8);
  sol.autoUpdateExtends = false;
  Object.assign(sol, {
    orthoLeft: -2.3,
    orthoRight: 2.3,
    orthoTop: 2.4,
    orthoBottom: -2.4,
    shadowMinZ: 1,
    shadowMaxZ: 16,
  });
  const sombra = new ShadowGenerator(2048, sol);
  sombra.usePercentageCloserFiltering = true;
  sombra.bias = 0.0012;
  sombra.normalBias = 0.02;

  const chao = MeshBuilder.CreateCylinder(
    'chao',
    { diameterTop: 3, diameterBottom: 3.12, height: 0.07, tessellation: 96 },
    cena,
  );
  chao.position.y = -0.03;
  const piso = new StandardMaterial('piso', cena);
  piso.diffuseColor = cor3('#2a2d3a');
  piso.specularColor = Color3.Black();
  chao.material = piso;
  chao.receiveShadows = true;
  const aro = MeshBuilder.CreateTorus(
    'aro',
    { diameter: 3.05, thickness: 0.016, tessellation: 96 },
    cena,
  );
  aro.position.y = -0.03;
  const luzAro = new StandardMaterial('aro', cena);
  luzAro.disableLighting = true;
  aro.material = luzAro;

  const corpo = criaCorpo(dados.ossos);
  const pais = dados.ossos.map((o) => o.p);
  const nascem = dados.ossos.map((o) => new Matrix4().makeTranslation(...o.at));
  const prontos = new Map<Visual, { raiz: AbstractMesh[]; juntas: TransformNode[] }>();
  let atual: { raiz: AbstractMesh[]; juntas: TransformNode[] } | null = null;
  const tom = { quente: new Color3(), frio: new Color3() };

  function material(from: any, nome: string) {
    const pintura = nome.startsWith('pintura');
    const pele = nome.startsWith('pele');
    const m = new CustomMaterial(nome, cena);
    m.backFaceCulling = false;
    m.specularColor = Color3.Black();
    m.diffuseColor = Color3.White();
    if (from.albedoTexture) m.diffuseTexture = from.albedoTexture;
    if (from.bumpTexture) m.bumpTexture = from.bumpTexture;
    m.AddUniform('uQuente', 'vec3', tom.quente);
    m.AddUniform('uFrio', 'vec3', tom.frio);
    m.AddUniform('paraSol', 'vec3', new Vector3(...SOL).normalize());
    if (from.metallicTexture) m.AddUniform('ormTex', 'sampler2D', null);
    if (from.emissiveTexture) m.AddUniform('luzTex', 'sampler2D', null);
    m.onBindObservable.add(() => {
      const e = m.getEffect();
      if (from.metallicTexture) e.setTexture('ormTex', from.metallicTexture);
      if (from.emissiveTexture) e.setTexture('luzTex', from.emissiveTexture);
      e.setColor3('uQuente', tom.quente);
      e.setColor3('uFrio', tom.frio);
    });
    m.Vertex_Definitions('varying vec3 vRepouso;');
    m.Vertex_MainEnd('vRepouso = position;');
    if (pintura)
      m.Vertex_Before_PositionUpdated('positionUpdated += normalize(normalUpdated) * 0.0025;');
    m.Fragment_Definitions(`varying vec3 vRepouso;\n${ANIME.replaceAll('viewMatrix', 'view')}`);
    // A conta inteira é feita no espaço da câmera, como no Three.js.
    m.Fragment_Before_FragColor(`{
      vec3 tinta = baseColor.rgb;
      vec3 orm = vec3(1.0, 0.62, 0.0);
      ${from.metallicTexture ? 'orm = texture2D(ormTex, vDiffuseUV).rgb;' : ''}
      vec3 nv = normalize(mat3(view) * normalW), vv = normalize(mat3(view) * viewDirectionW), lv = normalize(mat3(view) * paraSol);
      if (dot(nv, vv) < 0.0) nv = -nv;
      vec3 redondo = normalize(mat3(view) * normalize((vRepouso - vec3(0.0, 2.78, -0.02)) * vec3(1.0, 0.45, 1.0)));
      vec3 c = ${pintura ? 'tinta * mix(vec3(0.72, 0.62, 0.74), vec3(1.0), shadow)' : `anime(tinta, nv, redondo, vv, lv, shadow, orm, ${pele ? '1.0' : '0.0'})`};
      ${from.emissiveTexture ? 'c += texture2D(luzTex, vDiffuseUV).rgb * 3.2;' : ''}
      color = vec4(c, 1.0);
    }`);
    if (pintura) {
      m.zOffset = -2;
      m.zOffsetUnits = -40;
    }
    return m;
  }

  async function abre(v: Visual) {
    const file = new File([await dados.glb(v)], `${v}.glb`);
    const r = await SceneLoader.ImportMeshAsync('', '', file, cena, undefined, '.glb');
    for (const x of r.meshes) {
      if (!x.material) continue;
      const nome = x.material.name;
      x.material = material(x.material, nome);
      x.receiveShadows = true;
      x.hasVertexAlpha = false; // ali vai a sombra de contato, e não transparência
      x.alwaysSelectAsActiveMesh = true;
      if (!nome.startsWith('pintura')) {
        sombra.addShadowCaster(x);
        x.renderOutline = true;
        x.outlineWidth = 0.004;
        x.outlineColor = new Color3(0.02, 0.012, 0.022);
      }
    }
    const nomes = new Map(r.transformNodes.map((t) => [t.name, t]));
    return { raiz: r.meshes, juntas: dados.ossos.map((o) => nomes.get(o.n) as TransformNode) };
  }

  const cano = new DefaultRenderingPipeline('cano', true, cena, [camera]);
  cano.samples = 4;
  cano.bloomEnabled = true;
  cano.bloomThreshold = 1;
  cano.bloomWeight = 0.3;
  cano.imageProcessingEnabled = true;
  cena.imageProcessingConfiguration.toneMappingEnabled = false;

  let enq: Enquadre = ENQUADRES.corpo;
  const mira = () => {
    camera.fov = (enq.fov * Math.PI) / 180;
    camera.position.set(enq.alvo[0], enq.alvo[1] + enq.longe * 0.045, enq.longe);
    camera.setTarget(new Vector3(...enq.alvo));
  };
  const mundo = dados.ossos.map(() => new Matrix4());
  const [p, q, s, m4] = [new V(), new Q(), new V(), new Matrix4()];
  return {
    nome: 'Babylon.js',
    cena,
    engine,
    async veste(v: Visual) {
      let m = prontos.get(v);
      if (!m) {
        m = await abre(v);
        prontos.set(v, m);
      }
      for (const [, x] of prontos) for (const y of x.raiz) y.setEnabled(x === m);
      atual = m;
      const a = AMBIENTE[v];
      tom.quente.copyFrom(cor3(a.quente));
      tom.frio.copyFrom(cor3(a.frio));
      const c = cor3(a.ceu);
      cena.clearColor = new Color4(c.r, c.g, c.b, 1);
      luzAro.emissiveColor = cor3(a.quente, 1.6);
      await cena.whenReadyAsync();
    },
    enquadra(e: Enquadre) {
      enq = e;
      mira();
    },
    tamanho(w: number, h: number, dpr = 1) {
      engine.setSize(Math.round(w * dpr), Math.round(h * dpr));
      mira();
    },
    toca: (m: MoveName, t: number) => corpo.toca(m, t),
    quadro(t: number, giro: number, parado = false) {
      corpo.passo(t, giro, parado);
      corpo.rig.skeleton.bones.forEach((b, i) =>
        mundo[i]?.multiplyMatrices(b.matrixWorld, nascem[i] as Matrix4),
      );
      atual?.juntas.forEach((j, i) => {
        const pai = pais[i] as number;
        const local =
          pai < 0
            ? m4.copy(mundo[i] as Matrix4)
            : m4
                .copy(mundo[pai] as Matrix4)
                .invert()
                .multiply(mundo[i] as Matrix4);
        local.decompose(p, q, s);
        j.position.set(p.x, p.y, p.z);
        j.rotationQuaternion ??= new Quaternion();
        j.rotationQuaternion.set(q.x, q.y, q.z, q.w);
      });
      cena.render();
    },
    solta() {
      engine.dispose();
    },
  };
}
