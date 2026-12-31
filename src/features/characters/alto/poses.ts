import { Matrix4, Quaternion, Vector3 } from 'three';

import type { BoneData, Seat } from './corpo';
import { type Rider, riding, sitting, VICTORY } from './posturas';
import type { ClipLibrary } from './clipes';
import { createClips } from './clipes';
import { given } from './dado';
import type { Volume } from './molas';
import type { Figure } from './montagem';

/** As poses que não vêm de clipe: sentado no sofá e de braço erguido, para as fotos. */

const boneOf = (figure: Figure, name: string) => {
  const index = figure.sheet.ossos.findIndex(({ n }) => n === name);
  return given(figure.rig.skeleton.bones[index]).matrixWorld;
};
const spotOf = (bones: readonly BoneData[], matrix: Matrix4, name: string) =>
  new Vector3(...given(bones.find(({ n }) => n === name)).at).applyMatrix4(matrix);

/** Quem foi modelado de mão aberta fecha os dedos com o punho de um clipe; devolve quem fecha, para usar a cada quadro. */
function createFists(figure: Figure, library: ClipLibrary) {
  const { ossos } = figure.sheet;
  if (ossos.some(({ abre }) => abre)) return () => undefined;
  const { turns } = createClips(library, ossos).read('Punch_Jab', 0);
  const { bones } = figure.rig.skeleton;
  const fingers = ossos.flatMap(({ n, p, at }, i) => {
    if (!n.startsWith('finger')) return [];
    const wrist = `wrist.${n.slice(-1)}`;
    const fold = given(turns.get(wrist))
      .clone()
      .invert()
      .multiply(given(turns.get(n)));
    return [
      { at, fold, own: given(bones[i]), parent: given(bones[p]), wrist: boneOf(figure, wrist) },
    ];
  });
  return () => {
    for (const { at, fold, own, parent, wrist } of fingers) {
      const turn = new Quaternion().setFromRotationMatrix(wrist).multiply(fold);
      const spot = new Vector3(...at).applyMatrix4(parent.matrixWorld);
      own.matrixWorld
        .compose(spot, turn, new Vector3(1, 1, 1))
        .multiply(new Matrix4().makeTranslation(-at[0], -at[1], -at[2]));
    }
  };
}

/** As armas ficam guardadas: sentado ou montado, as mãos seguram outra coisa. */
function sheathe(figure: Figure) {
  for (const { n } of figure.sheet.ossos)
    if (n.startsWith('arma.')) boneOf(figure, n).makeScale(0, 0, 0);
}

/** O pano que passa do assento some: sentado, a capa fica dobrada atrás, no sofá. */
function tuck(figure: Figure, seat: number) {
  const { bones } = figure.rig.skeleton;
  for (const { colunas, linhas, ossos } of figure.sheet.molas.panos)
    for (let col = 0; col < colunas; col += 1) {
      let end: Vector3 | null = null;
      for (let row = 0; row < linhas; row += 1) {
        const index = given(ossos[row * colunas + col]);
        const { matrixWorld } = given(bones[index]);
        const spot = new Vector3(...given(figure.sheet.ossos[index]).at).applyMatrix4(matrixWorld);
        if (end) matrixWorld.makeScale(0, 0, 0).setPosition(end);
        else if (spot.y < seat + 0.04) end = spot;
      }
    }
}

/** Sentado: a mão de dentro dá o soquinho no parceiro, e as armas ficam em casa. Devolve o punho que segura o controle. */
export function sit(figure: Figure, seat: 'esq' | 'dir', library: ClipLibrary) {
  figure.rig.pose(sitting(seat === 'esq' ? 'left' : 'right'), 0);
  createFists(figure, library)();
  sheathe(figure);
  const high = spotOf(figure.sheet.ossos, boneOf(figure, 'root'), 'root').y - 0.16;
  figure.settle(0, high);
  tuck(figure, high);
  figure.express({ sorriso: 0.8 });
  const side = seat === 'esq' ? 'R' : 'L';
  return { side, wrist: boneOf(figure, `wrist.${side}`) } as const;
}

export function cheer(figure: Figure, library: ClipLibrary) {
  figure.rig.pose(VICTORY, 0.1);
  createFists(figure, library)();
  figure.settle(0.1);
  figure.express({ sorriso: 1 });
}

/** O assento e o corpo do bicho em volta dele. */
export interface Saddle extends Seat {
  volumes: readonly Volume[];
}
/** Põe a pessoa em cima do mascote (ADR-123) e a leva junto, quadro a quadro. */
export function createRider(figure: Figure, library: ClipLibrary) {
  const close = createFists(figure, library);
  return (seat: Saddle, rider: Rider, seconds: number, still: boolean) => {
    figure.rig.pose(riding(rider), 0, seat);
    close();
    sheathe(figure);
    figure.straddle(seat.volumes);
    const way = new Vector3(0, 0, 1).applyQuaternion(seat.turn);
    figure.loosen(Math.atan2(way.x, way.z), seconds, 0.12 + rider.run * 0.75, still);
    const blink = rider.time % 3.7;
    figure.express({
      sorriso: 0.45 + 0.4 * Math.max(rider.run, rider.cheer),
      piscar: blink < 0.16 ? 1 - Math.abs((blink / 0.16) * 2 - 1) : 0,
    });
  };
}

/** Gira a arma no próprio eixo, sem sair da mão. */
export function twist(figure: Figure, angle: number) {
  const { cima } = given(figure.sheet.armas?.['arma.R']);
  const place = boneOf(figure, 'arma.R');
  const fist = spotOf(figure.sheet.ossos, place, 'arma.R');
  const axis = new Vector3(...cima).transformDirection(place);
  place
    .premultiply(new Matrix4().makeTranslation(-fist.x, -fist.y, -fist.z))
    .premultiply(new Matrix4().makeRotationAxis(axis, angle))
    .premultiply(new Matrix4().makeTranslation(fist));
}
