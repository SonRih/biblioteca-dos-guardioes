import {
  Color,
  DirectionalLight,
  Group,
  Mesh,
  type MeshStandardMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  type Texture,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { characterLayers, type CharacterLook } from '../../domain/characters/look';
import { MODELS } from './model-files';

/** O cinza em que a peça tingível foi modelada: a cor escolhida entra no lugar dele. */
const NEUTRAL = new Color('#ededed');
/** Altura para onde a câmera olha, no meio do boneco. */
const MIDDLE = 1.62;

const loader = new GLTFLoader();
const files = new Map<string, Promise<GLTF | null>>();

async function unpack(url: string): Promise<GLTF> {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error('modelo do personagem não carregou');
  const plain = response.body.pipeThrough(new DecompressionStream('gzip'));
  return loader.parseAsync(await new Response(plain).arrayBuffer(), '');
}

function load(name: string): Promise<GLTF | null> {
  const url = MODELS[`./modelos/${name}.bin`];
  if (!url) return Promise.resolve(null); // nem toda peça existe (ex.: careca, mãos sem luva)
  let file = files.get(url);
  if (!file) {
    file = unpack(url).catch((error: unknown) => {
      files.delete(url);
      throw error;
    });
    files.set(url, file);
  }
  return file;
}

/** Flanela: as mesmas faixas do render, calculadas pela posição na roupa. */
function plaid(material: MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vCloth;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvCloth = (modelMatrix * vec4(position, 1.0)).xy;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vCloth;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 band = abs(mod(vCloth, 0.15) - 0.075);
        diffuseColor.rgb *= (band.x > 0.0435 ? 0.34 : 1.1) * (band.y > 0.0435 ? 0.34 : 1.1);`,
      );
  };
}

/** Uma cópia da peça com a cor escolhida. A malha é compartilhada; só o material é novo. */
function dress(model: GLTF, color: string | null, shine: Texture | null): Group {
  const piece = model.scene.clone(true);
  piece.traverse((item) => {
    if (!(item instanceof Mesh)) return;
    const material = (item.material as MeshStandardMaterial).clone();
    if (material.userData.tinge && color) {
      const { r, g, b } = new Color(color);
      const base = material.color;
      const glow = material.emissive;
      base.setRGB((base.r / NEUTRAL.r) * r, (base.g / NEUTRAL.g) * g, (base.b / NEUTRAL.b) * b);
      if (glow.getHex() !== 0) {
        glow.setRGB((glow.r / NEUTRAL.r) * r, (glow.g / NEUTRAL.g) * g, (glow.b / NEUTRAL.b) * b);
      }
    }
    // Metal vive do reflexo: ganha a sala inteira, e não a luz baixa do resto.
    if (material.metalness > 0.5) {
      material.envMap = shine;
      material.envMapIntensity = 0.6;
    }
    if (material.userData.xadrez) plaid(material);
    item.material = material;
  });
  return piece;
}

export interface Stage3D {
  /** Troca a aparência; a anterior fica na tela até a nova estar pronta. */
  wear(look: CharacterLook): Promise<void>;
  /** Volta em torno do próprio eixo, em radianos: 0 é de frente. */
  turn(angle: number): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

/** O palco 3D de um personagem (ADR-104). Desenha só quando algo muda. */
export function createStage(canvas: HTMLCanvasElement): Stage3D {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new Scene();
  const room = new PMREMGenerator(renderer);
  scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  room.dispose();
  // As mesmas luzes da foto: principal à esquerda, fria à direita e duas quentes por trás.
  for (const [x, y, z, power, tone] of [
    [-3.4, 5.2, 4.6, 2.1, '#fff1dc'],
    [4.2, 2.4, 3.2, 0.55, '#c9d6ff'],
    [2.6, 4.2, -3.4, 1.9, '#ffb04a'],
    [-3.2, 2.6, -3, 1.1, '#ffd9a0'],
  ] as const) {
    const light = new DirectionalLight(tone, power);
    light.position.set(x, y, z);
    scene.add(light);
  }
  const camera = new PerspectiveCamera(17.4, 0.8, 1, 40);
  camera.position.set(0, 2.75, 13.2);
  camera.lookAt(new Vector3(0, MIDDLE, 0));

  const body = new Group();
  scene.add(body);
  let current = 0;
  let gone = false;
  const draw = () => {
    if (!gone) renderer.render(scene, camera);
  };
  const strip = () => {
    body.traverse((item) => {
      if (item instanceof Mesh) (item.material as MeshStandardMaterial).dispose();
    });
    body.clear();
  };

  return {
    async wear(look) {
      current += 1;
      const mine = current;
      const layers = characterLayers(look, false);
      const pieces = await Promise.all(
        layers.map(async ({ name, color }) => ({ name, color, model: await load(name) })),
      );
      if (mine !== current || gone) return;
      strip();
      for (const { color, model } of pieces) {
        if (model) body.add(dress(model, color, scene.environment));
      }
      draw();
    },
    turn(angle) {
      body.rotation.y = angle;
      draw();
    },
    resize(width, height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      draw();
    },
    dispose() {
      gone = true;
      strip();
      scene.environment?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
