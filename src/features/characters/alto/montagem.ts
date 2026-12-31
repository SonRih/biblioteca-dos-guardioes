import {
  DetachedBindMode,
  type BufferGeometry,
  Color,
  type Material,
  Matrix4,
  type MeshBasicMaterial,
  type MeshLambertMaterial,
  type MeshStandardMaterial,
  Quaternion,
  SkinnedMesh,
  type Vector2,
  Vector3,
  type Vector4,
} from 'three';

import { type BoneData, createRig, type Seat } from './corpo';
import { createActor, type Moment, type Role } from './atos';
import { type ClipLibrary, createClips, type Weapon } from './clipes';
import { given } from './dado';
import type { Bursts } from './efeitos';
import { finishMaterial, type Light, outlineMaterial } from './luz';
import { createSprings, type SpringSheet, type Temper } from './molas';
import type { Pose } from './posturas';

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
/** Uma malha pronta para vestir o esqueleto. */
export interface Part {
  geometry: BufferGeometry;
  material: MeshStandardMaterial;
  /** Expressões do rosto: o nome de cada uma e o lugar dela na malha. */
  morphs?: Record<string, number>;
  /** Peça montável: pintura neutra, com a cor entrando por zona. */
  dyed?: boolean;
  /** Que cores ela segue; sem isto, a que o próprio modelo diz. */
  zone?: string;
  zone2?: string;
  /** A cor do avesso. */
  lining?: string;
  /** Quanto recua por estar debaixo de outra peça, e quantas vezes vale o que cada ponto já recua. */
  sink?: Vector2;
  /** Tem pano que cai em volta das pernas. */
  skirt?: boolean;
  /** Voa em volta da pessoa: não faz sombra nela. */
  airy?: boolean;
}

/** Na arma da mão direita, como foi modelada: as duas pontas do fio da lâmina, ou de onde e para onde sai o tiro. */
export interface Edges {
  blade?: readonly [Three, Three];
  muzzle?: { from: Three; to: Three };
}
/** Uma asa: os ossos dela, da raiz à ponta, e de que lado fica. */
export interface Wing {
  bones: readonly string[];
  side: 1 | -1;
}
/** O que voa em volta: voltas por segundo em torno da pessoa, quanto sobe, voltas em torno de si e de onde começa. */
export interface Float {
  bone: string;
  rhythm: readonly [turn: number, rise: number, spin: number, phase: number];
}
const FLOOR = 0.02;
/** Voltas por segundo a partir das quais a coisa voa em volta da pessoa; abaixo disso ela só balança. */
const FLIES = 0.06;
/** Quanto ela balança para cada lado, em radianos, e quanto desce ao cruzar a frente. */
const SWING = 0.2;
const DIP = 1.05;
/** Passos até o cabelo e o pano pararem no lugar. */
const SETTLE = 90;
const WEAPON = 'arma.R';
const UP = new Vector3(0, 1, 0);
const AHEAD = new Vector3(0, 0, 1);

/** Põe malhas, cabelo, pano, rosto e gestos no mesmo esqueleto. */
export function assemble({
  sheet,
  library,
  parts,
  role,
  temper,
  edges = {},
  wings = [],
  floats = [],
  mood = {},
  light,
}: {
  sheet: Sheet;
  library: ClipLibrary;
  parts: readonly Part[];
  role: Role;
  temper: Temper;
  edges?: Edges;
  wings?: readonly Wing[];
  floats?: readonly Float[];
  /** Quanto vale cada expressão neste rosto: a boca séria não sorri, o olho fechado não pisca. */
  mood?: Partial<Record<string, number>>;
  light: Light;
}) {
  const rig = createRig(sheet.ossos);
  const springs = createSprings(rig.skeleton, sheet.ossos, sheet.molas, temper);
  const middle = new Vector3(...sheet.cabeca);

  const meshes: SkinnedMesh[] = [];
  const lines: SkinnedMesh[] = [];
  const faces: { mesh: SkinnedMesh; targets: [string, number][] }[] = [];
  const channels = new Map<string, ((color: string) => void)[]>();
  const listen = (channel: string | undefined, paint: (color: string) => void) => {
    if (channel) channels.set(channel, [...(channels.get(channel) ?? []), paint]);
  };
  for (const { geometry, material: from, morphs, dyed = false, ...part } of parts) {
    const { zone, zone2, lining, sink, skirt, airy } = part;
    const layer = { ...(sink && { sink }), ...(skirt && { legs: springs.legs }) };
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
      const gain = material.userData.ganho as number | undefined;
      listen(zone ?? canal, (color) => material.color.set(color).multiplyScalar(gain ?? 1));
      const second = material.userData.cor2 as Color | undefined;
      if (second) listen(zone2, (color) => second.set(color));
      const inside = material.userData.forro as Vector4 | undefined;
      if (inside)
        listen(lining, (color) => {
          const { r, g, b } = new Color(color);
          inside.set(r, g, b, 1);
        });
      if (morphs) {
        const targets = Object.entries(morphs);
        mesh.morphTargetDictionary = morphs;
        mesh.morphTargetInfluences = targets.map(() => 0);
        faces.push({ mesh, targets });
      }
      return mesh;
    };
    const mesh = add(finishMaterial(from, light, middle, dyed, layer));
    mesh.receiveShadow = true;
    const solid = !from.transparent && from.name !== 'olho' && from.name !== 'traco';
    mesh.castShadow = solid && !airy;
    if (solid) lines.push(add(outlineMaterial(from, dyed, layer)));
  }

  const index = new Map(sheet.ossos.map(({ n }, i) => [n, i]));
  const at = (bone: string) =>
    new Vector3(...(given(sheet.ossos[given(index.get(bone))]).at as Three));
  const matrix = (bone: string) => given(rig.skeleton.bones[given(index.get(bone))]).matrixWorld;
  /** As armas e tudo o que pende delas. */
  const carried = new Set<number>();
  sheet.ossos.forEach(({ n, p }, i) => {
    if (n.startsWith('arma.') || carried.has(p)) carried.add(i);
  });

  // ------------------------------------------------------------ arma
  const weapon = sheet.armas?.[WEAPON];
  const blade = edges.blade?.map((spot) => new Vector3(...spot));
  const muzzle = edges.muzzle && {
    from: new Vector3(...edges.muzzle.from),
    to: new Vector3(...edges.muzzle.to),
  };
  const tips = (weapon?.pontas ?? []).map((tip) => new Vector3(...tip));
  /** Se a ponta da arma passaria do chão, ela gira na mão até encostar nele. */
  const landWeapon = (planted: boolean) => {
    if (tips.length === 0) return;
    const place = matrix(WEAPON);
    const fist = at(WEAPON).applyMatrix4(place);
    const lowest = () =>
      tips
        .map((tip) => tip.clone().applyMatrix4(place))
        .reduce((low, tip) => (tip.y < low.y ? tip : low));
    if (planted && weapon) {
      // A mão corre pela haste até a ponta de baixo encostar no chão.
      const along = new Vector3(...weapon.cima).transformDirection(place);
      if (along.y > 0.5) {
        along.multiplyScalar((FLOOR + 0.005 - lowest().y) / along.y);
        place.premultiply(new Matrix4().makeTranslation(along.x, along.y, along.z));
        return;
      }
    }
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

  // ------------------------------------------------------------ asas
  let beat = 0;
  const spread = new Quaternion();
  /**
   * Quanto cada osso das asas gira em relação ao de antes: respiram no descanso e batem com força quando o corpo age. `fold`: quanto
   * elas se recolhem para trás.
   */
  const flutter = (seconds: number, acting: boolean, fold = 0) => {
    beat += seconds * (acting ? 9 : 1.7);
    const turns = new Map<string, Quaternion>();
    for (const { bones, side } of wings)
      bones.forEach((bone, i) => {
        const wave = Math.sin(beat - i * 0.7) * (acting ? 0.42 : 0.09) * (i ? 0.7 : 1);
        const back = wave + (acting ? 0.1 : 0) + fold * (i ? 0.35 : 1);
        const turn = new Quaternion().setFromAxisAngle(UP, side * back);
        turns.set(bone, turn.multiply(spread.setFromAxisAngle(AHEAD, side * wave * 0.45)));
      });
    return turns;
  };
  /** No movimento gravado o giro é no mundo: o da asa se soma ao do peito. */
  const flap = ({ turns }: Moment['frame'], seconds: number, acting: boolean) => {
    const chest = turns.get('spine01');
    if (!chest || wings.length === 0) return;
    const own = flutter(seconds, acting);
    for (const { bones } of wings) {
      const turn = chest.clone();
      for (const bone of bones) turns.set(bone, turn.multiply(given(own.get(bone))).clone());
    }
  };

  /** Meia largura delas abertas; zero para quem não tem. */
  const span = () => {
    const own = new Set(wings.flatMap(({ bones }) => bones.map((bone) => index.get(bone))));
    let wide = 0;
    if (own.size > 0)
      for (const { geometry } of parts) {
        const [spots, bones] = [
          geometry.getAttribute('position'),
          geometry.getAttribute('skinIndex'),
        ];
        for (let i = 0; i < spots.count; i += 1)
          if (own.has(bones.getX(i))) wide = Math.max(wide, Math.abs(spots.getX(i)));
      }
    return wide;
  };

  // ------------------------------------------------------------ o que voa em volta
  const hovering = floats.map(({ bone, rhythm }) => ({
    at: at(bone),
    place: matrix(bone),
    rhythm,
  }));
  let drift = 0;
  /** Quanto a pessoa saiu do lugar dela: montada, o que voa sobe junto. */
  const away = new Vector3();
  const step = new Matrix4();
  /**
   * O que é lento balança no lugar dele, sem nunca passar na frente do rosto; o que voa de verdade dá a volta inteira e
   * desce quando cruza a frente.
   */
  const hover = (angle: number, seconds: number) => {
    drift += seconds;
    for (const { at: from, place, rhythm } of hovering) {
      const [turn, rise, spin, phase] = rhythm;
      const round = 2 * Math.PI;
      const flies = turn > FLIES;
      const way = flies
        ? drift * turn * round
        : SWING * Math.sin((drift * turn * 1.5 + phase) * round);
      const ahead = Math.max(0, Math.cos(way + Math.atan2(from.x, from.z)));
      const lift =
        Math.sin((drift * 0.22 + phase) * round) * rise - (flies ? DIP * ahead * ahead : 0);
      place
        .makeTranslation(away)
        .multiply(step.makeRotationY(angle + way))
        .multiply(step.makeTranslation(from.x, from.y + lift, from.z))
        .multiply(step.makeRotationY(flies ? 0 : (drift * spin + phase * 0.12) * round))
        .multiply(step.makeTranslation(-from.x, -from.y, -from.z));
    }
  };

  const air = new Vector3();
  const actor = createActor(role, createClips(library, sheet.ossos, sheet.armas));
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
    /** A pose parada e os gestos dela. */
    role,
    /** Quanto as asas abertas passam do corpo, do meio até a ponta. */
    wings: span(),
    /** Os ossos, para quem posa a figura por outro caminho (as fotos). */
    rig,
    /** Leva o corpo, o cabelo, o pano e o rosto ao instante pedido. `still`: já assentado, sem movimento. */
    move(moment: Moment, angle: number, seconds: number, still = false) {
      const { frame, grips, face, wind, planted, acting } = moment;
      flap(frame, seconds, acting);
      away.set(0, 0, 0);
      rig.play(frame, angle, grips);
      landWeapon(planted);
      this.loosen(angle, seconds, wind, still);
      this.express(face);
    },
    /** Posa sem movimento gravado: sentado, montado ou de braço erguido. */
    pose(
      pose: Pose,
      angle: number,
      {
        seat = null,
        seconds = 0,
        acting = false,
        fold = 0,
      }: { seat?: Seat | null; seconds?: number; acting?: boolean; fold?: number } = {},
    ) {
      rig.pose(pose, angle, seat, flutter(seconds, acting, fold));
      away.copy(at('root')).applyMatrix4(matrix('root')).sub(at('root'));
    },
    /** Com o corpo já no lugar, o que é solto nele o segue: cabelo, pano e o que voa em volta. */
    loosen(angle: number, seconds: number, wind: number, still: boolean) {
      hover(angle, seconds);
      air.set(-Math.sin(angle), 0, -Math.cos(angle)).multiplyScalar(wind);
      if (still) this.settle(angle);
      else springs.step(seconds, air, angle);
    },
    /** As armas saem de cena: sentada ou montada, a pessoa segura outra coisa. Vale até o próximo movimento. */
    stow() {
      for (const i of carried) given(rig.skeleton.bones[i]).matrixWorld.makeScale(0, 0, 0);
    },
    /** Os volumes do bicho em que a pessoa vai montada: o pano se deita neles. */
    straddle: springs.ride,
    /** Cabelo e pano caem no lugar de uma vez; sentado, o pano para na altura do assento. */
    settle(angle: number, seat?: number) {
      springs.reset(seat);
      for (let i = 0; i < SETTLE; i += 1) springs.step(1 / 60, air, angle);
    },
    express(face: Partial<Record<string, number>>) {
      for (const { mesh, targets } of faces)
        for (const [target, i] of targets)
          given(mesh.morphTargetInfluences)[i] = (face[target] ?? 0) * (mood[target] ?? 1);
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
      for (const paint of channels.get(channel) ?? []) paint(color);
    },
    /** `keep`: as pinturas continuam na placa de vídeo, porque a próxima montagem usa quase todas. */
    dispose(keep = false) {
      for (const mesh of meshes) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        const material = mesh.material as Material & Partial<MeshLambertMaterial>;
        if (!keep)
          for (const texture of [material.map, material.normalMap, material.aoMap])
            texture?.dispose();
        material.dispose();
      }
    },
  };
}
export type Figure = ReturnType<typeof assemble>;
