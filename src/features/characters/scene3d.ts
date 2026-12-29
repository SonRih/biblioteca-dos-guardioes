import {
  BufferGeometry,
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

import type { Showpiece } from '../../domain/characters/catalog';
import {
  characterLayers,
  showpiece,
  showsFringe,
  type CharacterLook,
} from '../../domain/characters/look';
import { cloudColor } from './cloud';
import { isNight } from './draw';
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

/** Tudo o que acompanha a cabeça quando ela se mexe (ADR-116). */
const ON_HEAD =
  /^(marca|olhos|sobrancelha|boca|brinco|barba|mascara|oculos|chapeu|noite)-|^cabelo-.+-(base|mechas|volume)$/;
/** Abaixo desta altura, o que está na peça `pele` é mão; acima, cabeça. */
const CHIN = 2.45;
const NECK = 2.62;
/** Onde o cabelo comprido se prende, e o meio do que flutua em volta. */
const CROWN = 2.95;
const HEART = 1.85;

/** Separa a cabeça das mãos, que vêm na mesma peça: os mesmos pontos, com outra lista de triângulos. */
function split(piece: Group): { head: Group; hands: Group } {
  const head = piece.clone(true);
  const part = (group: Group, up: boolean) => {
    group.updateMatrixWorld(true);
    const spot = new Vector3();
    group.traverse((item) => {
      if (!(item instanceof Mesh)) return;
      const whole = item.geometry as BufferGeometry;
      const spots = whole.getAttribute('position');
      const index = whole.getIndex();
      if (!index) return;
      const high = (corner: number) =>
        spot.fromBufferAttribute(spots, corner).applyMatrix4(item.matrixWorld).y > CHIN;
      const kept: number[] = [];
      for (let at = 0; at < index.count; at += 3) {
        const corners = [index.getX(at), index.getX(at + 1), index.getX(at + 2)] as const;
        if (high(corners[0]) === up) kept.push(...corners);
      }
      const geometry = new BufferGeometry();
      for (const [name, attribute] of Object.entries(whole.attributes)) {
        geometry.setAttribute(name, attribute);
      }
      geometry.setIndex(kept);
      item.geometry = geometry;
    });
    return group;
  };
  return { head: part(head, true), hands: part(piece, false) };
}

/** Roda de frente para quem olha. */
const wheel =
  (speed: number) =>
  ({ rotation }: Group, seconds: number) => {
    rotation.z = -seconds * speed;
  };
/** Em volta do corpo. */
const orbit =
  (speed: number) =>
  ({ rotation }: Group, seconds: number) => {
    rotation.y = seconds * speed;
  };
/** Vai e volta, para o que tem lado de cima: lanterna, ovo, fantasma. */
const swing =
  (reach: number) =>
  ({ rotation }: Group, seconds: number) => {
    rotation.z = Math.sin(seconds * 0.7) * reach;
  };

/** Como se move o que flutua em volta de cada uma. */
const DRIFTS: Record<Showpiece, (loose: Group, seconds: number) => void> = {
  corsario: orbit(0.6),
  ceifador: swing(0.16),
  monge: wheel(0.12),
  estelar: orbit(0.35),
  tempestade: ({ position }, seconds) => {
    position.x = Math.sin(seconds * 0.8) * 0.07;
  },
  trovao: (loose, seconds) => {
    loose.visible = Math.sin(seconds * 9) + Math.sin(seconds * 2.3) > -0.9;
  },
  cabra: swing(0.1),
  natal: wheel(0.1),
  frevo: wheel(0.3),
  toca: swing(0.12),
  arraial: swing(0.12),
  ventos: ({ rotation, position }, seconds) => {
    rotation.y = Math.sin(seconds * 0.6) * 0.3;
    position.y = HEART + Math.sin(seconds * 1.1) * 0.05;
  },
  papelao: wheel(0.14),
  lanterna: swing(0.14),
};

export interface Stage3D {
  /** Troca a aparência; a anterior fica na tela até a nova estar pronta. */
  wear(look: CharacterLook): Promise<void>;
  /** Volta em torno do próprio eixo, em radianos: 0 é de frente. */
  turn(angle: number): void;
  /** Um instante do personagem vivo: respira, mexe a cabeça, e o que é solto balança. */
  live(seconds: number): void;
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
  // O que flutua gira em volta do meio do boneco.
  const loose = new Group();
  loose.position.y = HEART;
  // Partes que se mexem sozinhas: a cabeça gira no pescoço; capa e cabelo comprido, onde se prendem.
  const joint = (height: number) => {
    const group = new Group();
    group.position.y = height;
    return group;
  };
  const chest = new Group();
  const head = joint(NECK);
  const tail = joint(CROWN);
  const cloak = joint(NECK);
  scene.add(body);
  let show: Showpiece | null = null;
  let current = 0;
  let gone = false;
  const draw = () => {
    if (!gone) renderer.render(scene, camera);
  };
  const strip = () => {
    body.traverse((item) => {
      if (item instanceof Mesh) (item.material as MeshStandardMaterial).dispose();
    });
    for (const group of [head, tail, cloak, chest, body]) group.clear();
  };

  return {
    async wear(look) {
      current += 1;
      const mine = current;
      // Debaixo da aba, a mecha que no desenho fica escondida furaria o chapéu; só o capuz a mostra.
      const layers = characterLayers(look, false, {
        night: isNight(),
        cloud: cloudColor(),
      }).filter(({ name }) => !name.endsWith('-mechas') || showsFringe(look.hat));
      const pieces = await Promise.all(
        layers.map(async (layer) => ({ ...layer, model: await load(layer.name) })),
      );
      if (mine !== current || gone) return;
      strip();
      loose.clear();
      loose.rotation.set(0, 0, 0);
      loose.position.set(0, HEART, 0);
      loose.visible = true;
      head.add(tail);
      tail.position.y = CROWN - NECK;
      body.add(loose, chest, head, cloak);
      show = showpiece(look);
      const attach = (group: Group, piece: Group, height: number) => {
        piece.position.y -= height;
        group.add(piece);
      };
      for (const { name, color, model, floating } of pieces) {
        if (!model) continue;
        const piece = dress(model, color, scene.environment);
        if (floating) attach(loose, piece, HEART);
        else if (name === 'pele') {
          const parts = split(piece);
          attach(head, parts.head, NECK);
          chest.add(parts.hands);
        } else if (name.startsWith('cabelo-') && name.endsWith('-tras')) attach(tail, piece, CROWN);
        else if (ON_HEAD.test(name)) attach(head, piece, NECK);
        else if (name === 'capa' || name.startsWith('costas-')) attach(cloak, piece, NECK);
        else chest.add(piece);
      }
      draw();
    },
    turn(angle) {
      body.rotation.y = angle;
      draw();
    },
    live(seconds) {
      if (show) DRIFTS[show](loose, seconds);
      const breath = Math.sin(seconds * 1.55);
      chest.scale.set(1 + breath * 0.004, 1 + breath * 0.007, 1 + breath * 0.012);
      head.position.y = NECK * (1 + breath * 0.007);
      head.rotation.set(
        Math.sin(seconds * 0.83) * 0.02,
        Math.sin(seconds * 0.47) * 0.05,
        breath * 0.006,
      );
      // Atrasado em relação à cabeça: é o que dá peso ao cabelo e ao pano.
      tail.rotation.set(
        0.02 + Math.sin(seconds * 0.83 - 0.9) * 0.035,
        0,
        Math.sin(seconds * 1.1) * 0.02,
      );
      cloak.position.y = head.position.y;
      cloak.rotation.set(
        0.015 + Math.sin(seconds * 1.2) * 0.03,
        0,
        Math.sin(seconds * 0.7) * 0.012,
      );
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
