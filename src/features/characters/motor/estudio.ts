import {
  BufferAttribute,
  DetachedBindMode,
  type BufferGeometry,
  DirectionalLight,
  HemisphereLight,
  type Material,
  Mesh,
  type MeshStandardMaterial,
  Matrix4,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SkinnedMesh,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { createRig, type BoneData, type Rig } from './corpo';
import { lineMaterial, NEUTRAL, pieceMaterial } from './material';

export type BodyKind = 'm' | 'f';
/** Os ossos dos dois corpos. */
export type Bones = Record<BodyKind, readonly BoneData[]>;
/** De onde vem cada peça; nulo quando ela não existe (careca, mão sem luva). */
export type Source = (name: string) => Promise<ArrayBuffer | null>;

interface Part {
  geometry: BufferGeometry;
  place: Matrix4;
  kind: string;
}

/** O caminho até o corpo feminino foi guardado em meias unidades. */
const FEM = 0.5;
const loader = new GLTFLoader();

/** A malha no corpo pedido: o arquivo traz o masculino e, por ponto, o caminho até o feminino. */
function fit(part: Part, body: BodyKind): BufferGeometry {
  const geometry = part.geometry.clone();
  const way = part.geometry.getAttribute('_fem');
  if (body === 'f') {
    const from = part.geometry.getAttribute('position');
    const scale = FEM / part.place.getMaxScaleOnAxis();
    const spots = new Float32Array(from.count * 3);
    for (let i = 0; i < from.count; i += 1) {
      spots[i * 3] = from.getX(i) + way.getX(i) * scale;
      spots[i * 3 + 1] = from.getY(i) + way.getY(i) * scale;
      spots[i * 3 + 2] = from.getZ(i) + way.getZ(i) * scale;
    }
    geometry.setAttribute('position', new BufferAttribute(spots, 3));
    geometry.setAttribute('normal', part.geometry.getAttribute('_nfem'));
  }
  geometry.deleteAttribute('_fem');
  geometry.deleteAttribute('_nfem');
  return geometry;
}

async function open(file: ArrayBuffer): Promise<Part[]> {
  const { scene } = await loader.parseAsync(file, '');
  scene.updateMatrixWorld(true);
  const parts: Part[] = [];
  scene.traverse((item) => {
    if (!(item instanceof Mesh)) return;
    const geometry = item.geometry as BufferGeometry;
    for (const [from, to] of [
      ['color', 'tone'],
      ['_acabamento', 'finish'],
    ] as const) {
      geometry.setAttribute(to, geometry.getAttribute(from));
      geometry.deleteAttribute(from);
    }
    parts.push({
      geometry,
      place: item.matrixWorld.clone(),
      kind: (item.material as Material).name,
    });
  });
  return parts;
}

const SKIN = /^(pele|pescoco|corpo)$/;
const HAIR = /^(cabelo|barba)-/;
const PAINT = /^(olhos|sobrancelha|boca|marca)-/;

export interface Garment {
  name: string;
  color: string | null;
  meshes: SkinnedMesh<BufferGeometry, MeshStandardMaterial>[];
  lines: SkinnedMesh[];
  /** Liga e apaga as lâmpadas de cada turno. */
  lamps: { turn: 1 | 2; glow: { value: number }; mesh: number }[];
  setTint: (color: string) => void;
}

export interface Studio {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  sun: DirectionalLight;
  rig: (body: BodyKind) => Rig;
  /** Monta uma peça no corpo pedido, fora da cena. */
  make: (name: string, color: string | null, body: BodyKind) => Promise<Garment | null>;
  drop: (garment: Garment) => void;
  dispose: () => void;
}

/** Olha para quem está em pé, da mesma distância na foto e no 3D: um entra no lugar do outro sem pulo. */
export function frameStanding(camera: PerspectiveCamera, aspect: number) {
  camera.fov = 17.4;
  camera.aspect = aspect;
  camera.position.set(0, 2.35, 13.2);
  camera.lookAt(new Vector3(0, 1.66, 0));
  camera.updateProjectionMatrix();
}

/** Luz, câmera e peças (ADR-118): serve ao palco do app e às fotos de `scripts/arte/fotos`. */
export function createStudio(
  canvas: HTMLCanvasElement,
  bones: Bones,
  source: Source,
  { shadows = 1024, keep = false }: { shadows?: number; keep?: boolean } = {},
): Studio {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: keep,
  });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = shadows > 0;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const room = new PMREMGenerator(renderer);
  scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  room.dispose();
  scene.add(new HemisphereLight('#c9d2ff', '#5c3f4c', 0.62));
  const sun = new DirectionalLight('#fff0da', 2.7);
  sun.position.set(-3.1, 5.0, 4.8);
  sun.castShadow = shadows > 0;
  sun.shadow.mapSize.set(shadows, shadows);
  Object.assign(sun.shadow.camera, {
    left: -1.8,
    right: 1.8,
    top: 2.2,
    bottom: -2.2,
    near: 2,
    far: 13,
  });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.018;
  sun.shadow.radius = 2;
  sun.target.position.set(0, 1.5, 0);
  const cool = new DirectionalLight('#8fb0ff', 0.55);
  cool.position.set(4.2, 2.4, 1.5);
  const back = new DirectionalLight('#ffb765', 1.5);
  back.position.set(2.4, 4, -4);
  scene.add(sun, sun.target, cool, back);

  const rigs = new Map<BodyKind, Rig>();
  const rig = (body: BodyKind) => {
    let made = rigs.get(body);
    if (!made) {
      made = createRig(bones[body]);
      rigs.set(body, made);
    }
    return made;
  };
  const files = new Map<string, Promise<Part[] | null>>();
  const fitted = new Map<string, BufferGeometry[]>();
  const parts = (name: string) => {
    let file = files.get(name);
    if (!file) {
      file = source(name).then((data) => (data ? open(data) : null));
      file.catch(() => files.delete(name));
      files.set(name, file);
    }
    return file;
  };

  return {
    renderer,
    scene,
    camera: new PerspectiveCamera(17.4, 0.8, 1, 40),
    sun,
    rig,
    async make(name, color, body) {
      const pieces = await parts(name);
      if (!pieces) return null;
      const key = `${body}/${name}`;
      let shapes = fitted.get(key);
      if (!shapes) {
        shapes = pieces.map((part) => fit(part, body));
        fitted.set(key, shapes);
      }
      const { skeleton } = rig(body);
      const painted = PAINT.test(name);
      const garment: Garment = {
        name,
        color,
        meshes: [],
        lines: [],
        lamps: [],
        setTint: (next) => {
          for (const tint of tints) tint.value.set(next);
        },
      };
      const tints: { value: { set: (color: string) => unknown } }[] = [];
      pieces.forEach(({ kind, place }, index) => {
        const geometry = shapes[index];
        if (!geometry) return;
        const glass = kind === 'vidro';
        const lamp = kind === 'luz1' || kind === 'luz2';
        const { material, tint, glow } = pieceMaterial({
          color: color ?? NEUTRAL,
          glass,
          lamp,
          skin: SKIN.test(name),
          hair: HAIR.test(name),
          flat: painted,
        });
        const add = <T extends Material>(paint: T) => {
          const mesh = new SkinnedMesh(geometry, paint);
          // O esqueleto já responde no lugar final: a malha só desfaz a compressão das posições.
          mesh.bindMode = DetachedBindMode;
          mesh.matrixAutoUpdate = false;
          mesh.matrix.copy(place);
          mesh.bind(skeleton, place);
          mesh.frustumCulled = false;
          return mesh;
        };
        const mesh = add(material);
        mesh.castShadow = !glass && !painted;
        mesh.receiveShadow = !glass;
        mesh.renderOrder = glass ? 2 : 0;
        tints.push(tint);
        if (lamp)
          garment.lamps.push({ turn: kind === 'luz1' ? 1 : 2, glow, mesh: garment.meshes.length });
        garment.meshes.push(mesh);
        if (!glass && !painted) garment.lines.push(add(lineMaterial(tint)));
      });
      return garment;
    },
    drop({ meshes, lines }) {
      for (const mesh of [...meshes, ...lines]) {
        mesh.removeFromParent();
        (mesh.material as Material).dispose();
      }
    },
    dispose() {
      for (const shapes of fitted.values()) for (const shape of shapes) shape.dispose();
      scene.environment?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
