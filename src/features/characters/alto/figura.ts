import {
  DetachedBindMode,
  type Material,
  Matrix4,
  type MeshBasicMaterial,
  type MeshLambertMaterial,
  type MeshStandardMaterial,
  Quaternion,
  SkinnedMesh,
  TextureLoader,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import type { FigureName } from '../../../domain/characters/catalog';
import { type BoneData, createRig } from '../motor/corpo';
import { createActor, type Moment } from './atos';
import { type ClipLibrary, createClips, type Weapon } from './clipes';
import { given } from './dado';
import type { Bursts } from './efeitos';
import { finishMaterial, type Light, outlineMaterial } from './luz';
import { createSprings, type SpringSheet, TEMPERS } from './molas';

type Three = [number, number, number];
/** O que acompanha cada modelo, como `scripts/arte/alta/encaixa.py` grava. */
export interface Sheet {
  ossos: BoneData[];
  armas?: Partial<Record<string, Weapon>>;
  /** A ponta de cada unha da garra esquerda, do indicador ao mínimo. */
  unhas?: Three[];
  molas: SpringSheet;
  /** O meio da cabeça, a altura do alto dela e a dos olhos. */
  cabeca: Three;
  alto: number;
  olho: number;
  /** Só na skin base: a cor de partida de cada peça que a pessoa pode mudar. */
  cores?: Partial<Record<string, string>>;
}
/** De onde vêm os arquivos de cada figura. */
export interface FigureSource {
  sheet: (figure: FigureName) => Promise<Sheet>;
  model: (figure: FigureName) => Promise<ArrayBuffer>;
  clips: () => Promise<ClipLibrary>;
}

/** Quem é mais alto que os outros entra um pouco menor, para caber no mesmo quadro. */
export const FIGURE_SIZE: Partial<Record<FigureName, number>> = { alvorada: 0.93, vazio: 0.84 };
/** Na arma, a partir do punho: [ao longo dela, para o lado]. O fio da lâmina, ou a boca do cano. */
const EDGES: Partial<Record<FigureName, { edge?: [Pair, Pair]; barrel?: Pair }>> = {
  alvorada: {
    edge: [
      [0.55, 0],
      [1.66, 0],
    ],
  },
  vazio: {
    edge: [
      [1.62, -0.35],
      [1.3, -1.36],
    ],
  },
  rastreadora: { barrel: [0.115, 0.66] },
};
type Pair = [number, number];
const FLOOR = 0.02;
/** Passos até o cabelo e o pano pararem no lugar. */
const SETTLE = 90;
const WEAPON = 'arma.R';

const loader = new GLTFLoader();
// A política de segurança do site não deixa ler a textura com `fetch`: ela entra como imagem comum.
loader.register((parser) => {
  parser.textureLoader = new TextureLoader(parser.options.manager);
  return { name: 'texturas' };
});

export async function openFigure(name: FigureName, source: FigureSource, light: Light) {
  const [sheet, file, library] = await Promise.all([
    source.sheet(name),
    source.model(name),
    source.clips(),
  ]);
  const { scene } = await loader.parseAsync(file, '');
  const rig = createRig(sheet.ossos);
  const springs = createSprings(rig.skeleton, sheet.ossos, sheet.molas, TEMPERS[name]);
  const middle = new Vector3(...sheet.cabeca);

  const meshes: SkinnedMesh[] = [];
  const lines: SkinnedMesh[] = [];
  const faces: { mesh: SkinnedMesh; targets: [string, number][] }[] = [];
  const channels = new Map<string, (MeshLambertMaterial | MeshBasicMaterial)[]>();
  scene.traverse((item) => {
    if (!(item instanceof SkinnedMesh)) return;
    const { geometry } = item as SkinnedMesh;
    const from = item.material as MeshStandardMaterial;
    const { ordem, canal } = from.userData as { ordem?: number; canal?: string };
    for (const texture of [from.map, from.normalMap, from.aoMap, from.emissiveMap])
      if (texture) texture.anisotropy = 8;
    const add = (material: MeshLambertMaterial | MeshBasicMaterial) => {
      const mesh = new SkinnedMesh(geometry, material);
      // O esqueleto já responde no lugar final.
      mesh.bindMode = DetachedBindMode;
      mesh.matrixAutoUpdate = false;
      mesh.bind(rig.skeleton, new Matrix4());
      mesh.frustumCulled = false;
      mesh.renderOrder = ordem ?? 0;
      meshes.push(mesh);
      if (canal) channels.set(canal, [...(channels.get(canal) ?? []), material]);
      if (item.morphTargetDictionary) {
        const targets = Object.entries(item.morphTargetDictionary);
        mesh.morphTargetDictionary = item.morphTargetDictionary;
        mesh.morphTargetInfluences = targets.map(() => 0);
        faces.push({ mesh, targets });
      }
      return mesh;
    };
    const mesh = add(finishMaterial(from, light, middle));
    mesh.receiveShadow = true;
    mesh.castShadow = !from.transparent && from.name !== 'olho' && from.name !== 'traco';
    if (mesh.castShadow) lines.push(add(outlineMaterial(from)));
  });

  const index = new Map(sheet.ossos.map(({ n }, i) => [n, i]));
  const at = (bone: string) =>
    new Vector3(...(given(sheet.ossos[given(index.get(bone))]).at as Three));
  const matrix = (bone: string) => given(rig.skeleton.bones[given(index.get(bone))]).matrixWorld;

  // ------------------------------------------------------------ arma
  const weapon = sheet.armas?.[WEAPON];
  /** Um ponto da arma como foi modelada: `cima` é o rumo da lâmina, `frente` o do cano. */
  const onWeapon = (along: number, aside: number, ahead = 0) => {
    const { cima, frente } = given(weapon);
    const up = new Vector3(...cima);
    const side = new Vector3(1, 0, 0).addScaledVector(up, -up.x).normalize();
    return at(WEAPON)
      .addScaledVector(up, along)
      .addScaledVector(side, aside)
      .addScaledVector(new Vector3(...frente), ahead);
  };
  const { edge, barrel } = (weapon && EDGES[name]) ?? {};
  const blade = edge?.map(([along, aside]) => onWeapon(along, aside));
  const muzzle = barrel && {
    from: onWeapon(barrel[0], 0, barrel[1]),
    to: onWeapon(barrel[0], 0, barrel[1] + 1),
  };
  const tips = (weapon?.pontas ?? []).map((tip) => new Vector3(...tip));
  /** Se a ponta da arma passaria do chão, ela gira na mão até encostar nele. */
  const landWeapon = () => {
    if (tips.length === 0) return;
    const place = matrix(WEAPON);
    const fist = at(WEAPON).applyMatrix4(place);
    const lowest = () =>
      tips
        .map((tip) => tip.clone().applyMatrix4(place))
        .reduce((low, tip) => (tip.y < low.y ? tip : low));
    for (let round = 0; round < 3; round += 1) {
      const way = lowest();
      if (way.y > FLOOR) return;
      way.sub(fist);
      const far = way.length();
      way.divideScalar(far);
      const y = Math.max(Math.min((FLOOR + 0.005 - fist.y) / far, 0.99), -0.99);
      const flat = new Vector3(way.x, 0, way.z);
      if (flat.lengthSq() < 1e-6) flat.set(0, 0, 1);
      flat.normalize().multiplyScalar(Math.sqrt(1 - y * y));
      const turn = new Quaternion().setFromUnitVectors(way, flat.setY(y));
      place
        .premultiply(new Matrix4().makeTranslation(-fist.x, -fist.y, -fist.z))
        .premultiply(new Matrix4().makeRotationFromQuaternion(turn))
        .premultiply(new Matrix4().makeTranslation(fist));
    }
  };

  const air = new Vector3();
  const actor = createActor(name, createClips(library, sheet.ossos, sheet.armas));
  const nails = (sheet.unhas ?? []).map((tip, i) => ({
    bone: `finger${String(i + 2)}-3.L`,
    root: at(`finger${String(i + 2)}-3.L`),
    tip: new Vector3(...tip),
  }));
  return {
    meshes,
    /** Os contornos, que saem primeiro no aparelho que não acompanha. */
    lines,
    sheet,
    actor,
    /** Os ossos, para quem posa a figura por outro caminho (as fotos). */
    rig,
    /** Leva o corpo, o cabelo, o pano e o rosto ao instante pedido. `still`: já assentado, sem movimento. */
    move({ frame, grips, face, wind }: Moment, angle: number, seconds: number, still = false) {
      rig.play(frame, angle, seconds, [0, 0], grips);
      landWeapon();
      air.set(-Math.sin(angle), 0, -Math.cos(angle)).multiplyScalar(wind);
      if (still) this.settle(angle);
      else springs.step(seconds, air, angle);
      this.express(face);
    },
    /** Cabelo e pano caem no lugar de uma vez; sentado, o pano para na altura do assento. */
    settle(angle: number, seat?: number) {
      springs.reset(seat);
      for (let i = 0; i < SETTLE; i += 1) springs.step(1 / 60, air, angle);
    },
    express(face: Partial<Record<string, number>>) {
      for (const { mesh, targets } of faces)
        for (const [target, i] of targets) given(mesh.morphTargetInfluences)[i] = face[target] ?? 0;
    },
    /** Solta os efeitos deste instante. */
    emit({ trail, scratch, bursts: due }: Moment, now: number, bursts: Bursts) {
      const place = weapon && matrix(WEAPON);
      const move = (spot: Vector3) => (place ? spot.clone().applyMatrix4(place) : spot);
      if (trail && blade?.[0] && blade[1]) bursts.trail(0, move(blade[0]), move(blade[1]), now);
      if (scratch)
        nails.forEach(({ bone, root, tip }, i) => {
          const own = matrix(bone);
          const near = root.clone().lerp(tip, 0.45).applyMatrix4(own);
          bursts.trail(i + 1, near, tip.clone().applyMatrix4(own), now);
        });
      for (const burst of due) {
        if (burst === 'poeira') bursts.dust(now);
        else if (burst === 'tiro') {
          if (!muzzle) continue;
          const from = move(muzzle.from);
          bursts.shot(from, move(muzzle.to).sub(from).normalize(), now);
        } else {
          const right = burst === 'impacto-direito';
          const hand = right ? 'R' : 'L';
          const fist = at(`finger3-1.${hand}`).applyMatrix4(matrix(`wrist.${hand}`));
          bursts.hit(fist, now, right ? 1.35 : 0.9);
        }
      }
    },
    /** Onde estão os olhos, no mundo. */
    eyes: (out: Vector3) => {
      const { x, z } = at('head');
      return out.set(x, sheet.olho - 0.02, z).applyMatrix4(matrix('head'));
    },
    /** Muda a cor de uma peça da skin base. */
    tint(channel: string, color: string) {
      for (const material of channels.get(channel) ?? []) material.color.set(color);
    },
    dispose() {
      for (const mesh of meshes) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        const material = mesh.material as Material & Partial<MeshLambertMaterial>;
        for (const texture of [material.map, material.normalMap, material.aoMap])
          texture?.dispose();
        material.dispose();
      }
    },
  };
}
export type Figure = Awaited<ReturnType<typeof openFigure>>;
