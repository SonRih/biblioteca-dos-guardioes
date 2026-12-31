import {
  Bone,
  BufferAttribute,
  type BufferGeometry,
  Color,
  DetachedBindMode,
  type InstancedBufferGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  Vector2,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { type Gear, GEARS, petAge, RIDE_LEVEL } from '../../../domain/characters/pets';
import { given } from './dado';
import { finishMaterial, type Light, outlineMaterial } from './luz';
import { unpack } from './pacote';
import { coat, type EyeData, eyeMaterial, furMaterial, thin } from './pelo';

/**
 * Uma criatura (ADR-123): esqueleto próprio, pelo em camadas, olhos desenhados e crescimento. Quem diz como ela se mexe é
 * `andar.ts`; aqui ela só sabe se montar, crescer, mudar de cor e copiar a posição dos ossos para a malha.
 */

type Three = [number, number, number];
/** Quanto um osso muda no filhote: tamanho nos três eixos e comprimento até o próximo. */
type Young = [x: number, y: number, z: number, long: number];
export interface CreatureSheet {
  tipo: 'quatro' | 'duas' | 'voa' | 'flutua' | 'lado';
  /** `rumo` e `face`: nas asas, para onde o osso aponta e a pena olha com a asa aberta. */
  ossos: { n: string; p: number; at: Three; rumo?: Three; face?: Three }[];
  zonas: Record<string, { nome: string; cor: string }>;
  filhote: Partial<Record<string, Young>>;
  escala?: number;
  /** Escamas por unidade de medida, em quem não tem pelo. */
  escamas?: number;
  /** Onde quem monta se senta, preso a que osso, e a largura das costas. */
  sela?: { osso: string; at: Three; larg: number };
  /** Quanto a boca fica aberta quando está em paz. */
  sorri?: number;
  /** Os trajes que servem nele. */
  trajes?: Gear[];
  /** Quem não anda como os outros: aos saltos, ou sem pressa. */
  marcha?: 'salto' | 'lenta';
  /** O que só cresce depois: o osso e a idade em que começa a aparecer. */
  brotam?: Partial<Record<string, number>>;
}

export interface Joint {
  name: string;
  /** O nome sem o lado: `ombro.L` e `ombro.R` são `ombro`. */
  kind: string;
  parent: Joint | null;
  /** Onde nasce no adulto, como foi modelado, e na idade de agora. */
  at: Vector3;
  home: Vector3;
  size: Vector3;
  /** O giro em relação ao pai, que o movimento escreve, e o que resulta dele no mundo. */
  local: Quaternion;
  turn: Quaternion;
  spot: Vector3;
  /** Quanto pulsa agora: chama que treme, olho que pisca. */
  puff: Vector3;
  bone: Bone;
  /** Numa asa aberta: o rumo do osso e para onde a pena olha. */
  wing: { way: Vector3; face: Vector3 } | null;
}

const ONE: Young = [1, 1, 1, 1];
/** Quando o mascote já carrega gente, o que brotou depois está inteiro. */
const GROWN = petAge(RIDE_LEVEL);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Ossos com nome, tamanho por idade e contas de ir do pai para o filho. */
export function createFrame(sheet: CreatureSheet) {
  const joints: Joint[] = [];
  for (const { n, p, at, rumo, face } of sheet.ossos) {
    const bone = new Bone();
    bone.matrixAutoUpdate = false;
    joints.push({
      name: n,
      kind: n.replace(/\d*(\.[LR])?$/, ''),
      parent: joints[p] ?? null,
      at: new Vector3(...at),
      home: new Vector3(...at),
      size: new Vector3(1, 1, 1),
      local: new Quaternion(),
      turn: new Quaternion(),
      spot: new Vector3(),
      puff: new Vector3(1, 1, 1),
      bone,
      wing: rumo && face ? { way: new Vector3(...rumo), face: new Vector3(...face) } : null,
    });
  }
  const named = new Map(joints.map((joint) => [joint.name, joint]));
  const young = (joint: Joint) => sheet.filhote[joint.kind] ?? ONE;
  const sprout = (joint: Joint, age: number) => {
    const from = sheet.brotam?.[joint.name];
    if (from === undefined) return 1;
    return Math.min(Math.max((age - from) / (Math.max(GROWN, from + 0.1) - from), 0.001), 1);
  };
  const grown = new Map<Joint, number>();
  const offset = new Vector3();
  const matrix = new Matrix4();
  const skeleton = new Skeleton(
    joints.map(({ bone }) => bone),
    joints.map(() => new Matrix4()),
  );
  return {
    joints,
    skeleton,
    find: (name: string) => named.get(name) ?? null,
    get: (name: string) => given(named.get(name)),
    /** 0 é o filhote e 1 é o adulto: corpo e patas mudam de proporção, e os pés continuam no chão. */
    grow(age: number) {
      for (const joint of joints) {
        const [x, y, z] = young(joint);
        // no arquivo a ordem é lado, frente, alto; aqui, lado, alto, frente
        const { parent } = joint;
        // o que brota tarde leva junto tudo o que nasce nele
        const bud = sprout(joint, age) * ((parent && grown.get(parent)) ?? 1);
        grown.set(joint, bud);
        joint.size.set(mix(x, 1, age), mix(z, 1, age), mix(y, 1, age)).multiplyScalar(bud);
        if (!parent) {
          joint.home.copy(joint.at);
          continue;
        }
        const long = mix(young(parent)[3], 1, age) * (grown.get(parent) ?? 1);
        joint.home
          .copy(joint.at)
          .sub(parent.at)
          .multiply(offset.set(long, long, long))
          .add(parent.home);
      }
      const feet = joints.filter(({ kind }) => kind === 'pata' || kind === 'pe');
      if (feet.length === 0) return;
      const low = Math.min(...feet.map(({ home, at, size }) => home.y - at.y * size.y));
      for (const joint of joints) joint.home.y -= low;
    },
    /** Põe um osso no lugar a partir do pai e do giro próprio dele. */
    follow: (joint: Joint) => {
      const { parent } = joint;
      if (!parent) return;
      joint.spot.copy(joint.home).sub(parent.home).applyQuaternion(parent.turn).add(parent.spot);
      joint.turn.copy(parent.turn).multiply(joint.local);
    },
    /** Leva tudo para a malha: `world` diz onde a criatura está e de que tamanho. */
    write(world: Matrix4) {
      for (const { bone, spot, turn, size, puff, at } of joints) {
        bone.matrixWorld
          .compose(spot, turn, offset.copy(size).multiply(puff))
          .multiply(matrix.makeTranslation(-at.x, -at.y, -at.z))
          .premultiply(world);
      }
    },
  };
}
export type Frame = ReturnType<typeof createFrame>;

const loader = new GLTFLoader();
interface Zoned {
  zona: string;
  zona2?: string;
  zona3?: string;
  zona4?: string;
  pele?: string;
  /** Tem pelo mesmo em quem é de escama. */
  felpuda?: boolean;
  /** Só aparece nesta idade, ou com este traje. */
  so?: 'adulto' | Gear;
}
export type CreatureSource = (name: string) => Promise<ArrayBuffer>;

/** Abre a criatura e monta as malhas dela. */
export async function openCreature(
  name: string,
  light: Light,
  source: CreatureSource,
  few = false,
) {
  const { scene, parser } = await loader.parseAsync(unpack(await source(name)), '');
  scene.updateMatrixWorld(true);
  const { extras } = parser.json as { extras: CreatureSheet & { escala?: number } };
  const frame = createFrame(extras);
  const meshes: SkinnedMesh[] = [];
  const lines: SkinnedMesh[] = [];
  const furs: InstancedBufferGeometry[] = [];
  const spent = new Set<{ dispose: () => void }>();
  const channels = new Map<string, ((color: string) => void)[]>();
  const listen = (zone: string | undefined, paint: (color: string) => void) => {
    if (zone) channels.set(zone, [...(channels.get(zone) ?? []), paint]);
  };
  const [length, blink, gaze, wind, covered] = [
    { value: 1 },
    { value: 0 },
    { value: new Vector2() },
    { value: new Vector3() },
    { value: new Vector3() },
  ];
  const middle = extras.ossos.find(({ n }) => n === 'cabeca')?.at ?? [0, 1, 0];
  const add = (geometry: BufferGeometry, material: SkinnedMesh['material']) => {
    const mesh = new SkinnedMesh(geometry, material);
    // O esqueleto já responde no lugar final.
    mesh.bindMode = DetachedBindMode;
    mesh.matrixAutoUpdate = false;
    mesh.bind(frame.skeleton, new Matrix4());
    mesh.frustumCulled = false;
    meshes.push(mesh);
    spent.add(geometry);
    for (const item of [material].flat()) spent.add(item);
    return mesh;
  };
  const found: [BufferGeometry, MeshStandardMaterial][] = [];
  scene.traverse((item) => {
    if (item instanceof Mesh)
      found.push([item.geometry as BufferGeometry, item.material as MeshStandardMaterial]);
  });
  for (const [geometry, from] of found) {
    const data = from.userData as Zoned & EyeData;
    toUnits(geometry, extras.escala);
    if (from.name === 'pelo') {
      const scales = data.felpuda ? undefined : extras.escamas;
      const { material, second, third, ember } = furMaterial(light, length, wind, {
        scales,
        covered: geometry.hasAttribute('_cobre') ? covered : undefined,
      });
      const fur = coat(geometry, few, Boolean(scales));
      furs.push(fur);
      const mesh = add(fur, material);
      mesh.receiveShadow = true;
      // Depois de tudo o que é sólido: a beira do pelo se mistura com o que já está lá.
      mesh.renderOrder = 1;
      // Só a pele faz sombra; as camadas de fora dobrariam o custo.
      const shade = add(geometry, new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
      shade.castShadow = true;
      listen(data.zona, (color) => material.color.set(color));
      listen(data.zona2, (color) => second.set(color));
      listen(data.zona3, (color) => third.set(color));
      listen(data.zona4, (color) => ember.set(color));
    } else if (from.name === 'olho') {
      const { material, lid } = eyeMaterial(data, blink, gaze);
      add(geometry, material);
      listen(data.zona, (color) => material.color.set(color));
      listen(data.pele, (color) => lid.set(color));
    } else {
      const material = finishMaterial(from, light, new Vector3(...middle), true);
      const mesh = add(geometry, material);
      mesh.castShadow = mesh.receiveShadow = !from.transparent;
      if (from.transparent) mesh.renderOrder = 6;
      if (data.so) mesh.userData.so = data.so;
      listen(data.zona, (color) => material.color.set(color));
      if (from.name === 'vidro' || from.name === 'luz') continue;
      const line = outlineMaterial(from, true);
      const edge = add(geometry, line);
      if (data.so) edge.userData.so = data.so;
      lines.push(edge);
      listen(data.zona, (color) =>
        line.color.set(color).multiplyScalar((line.userData.ganho as number | undefined) ?? 1),
      );
    }
  }
  const dye = new Color();
  /** O que só existe numa idade ou com um traje. */
  const staged = meshes.filter(({ userData }) => userData.so !== undefined);
  const drawn = new Set(lines);
  let grown = true;
  let outlined = true;
  let worn: readonly Gear[] = [];
  const show = () => {
    for (const line of lines) line.visible = outlined;
    for (const mesh of staged) {
      const so = mesh.userData.so as NonNullable<Zoned['so']>;
      const there = so === 'adulto' ? grown : worn.includes(so);
      mesh.visible = there && (outlined || !drawn.has(mesh));
    }
  };
  show();
  return {
    sheet: extras,
    frame,
    meshes,
    length,
    blink,
    gaze,
    wind,
    /** De 0, filhote, a 1, adulto. */
    grow(age: number) {
      frame.grow(age);
      length.value = mix(0.62, 1, age);
      grown = age > 0.62;
      show();
    },
    /** Põe o traje. A armadura vai com a sela, em quem carrega gente. */
    dress(gear: Gear | null) {
      worn =
        gear === 'armadura' && extras.trajes?.includes('sela')
          ? ['sela', 'armadura']
          : gear
            ? [gear]
            : [];
      covered.value.set(...(GEARS.map((item) => Number(worn.includes(item))) as Three));
      show();
    },
    /** Pinta cada zona com a cor de fábrica ou a que a pessoa escolheu. */
    paint(colors: Partial<Record<string, string>>) {
      for (const [zone, { cor }] of Object.entries(extras.zonas))
        for (const listener of channels.get(zone) ?? [])
          listener(`#${dye.set(colors[zone] ?? cor).getHexString()}`);
    },
    /** Para o aparelho que não acompanha: menos camadas de pelo e nenhum contorno. */
    lighten: () => {
      furs.forEach(thin);
      outlined = false;
      show();
    },
    dispose: () => {
      for (const mesh of meshes) mesh.removeFromParent();
      for (const item of spent) item.dispose();
      frame.skeleton.dispose();
    },
  };
}
export type Creature = Awaited<ReturnType<typeof openCreature>>;

/** As posições vêm em números inteiros. */
function toUnits(geometry: BufferGeometry, scale: number | undefined) {
  if (!scale) return;
  const at = geometry.getAttribute('position');
  const spots = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i += 1)
    for (let k = 0; k < 3; k += 1) spots[i * 3 + k] = at.getComponent(i, k) / scale;
  geometry.setAttribute('position', new BufferAttribute(spots, 3));
  geometry.boundingBox = null;
  geometry.boundingSphere = null;
}
