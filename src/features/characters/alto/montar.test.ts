import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

import { loadPacked } from '../packed';
import { type BoneData, createRig } from './corpo';
import { given } from './dado';
import { unpack } from './pacote';
import { type Pose, riding, sitting, VICTORY } from './posturas';

const FILES = import.meta.glob<string>('./pecas/corpo.bin', {
  eager: true,
  query: '?url&inline',
  import: 'default',
});
const file = unpack(await loadPacked(given(FILES['./pecas/corpo.bin'])));
const size = new DataView(file).getUint32(12, true);
const text = new TextDecoder().decode(new Uint8Array(file, 20, size));
const { ossos } = (JSON.parse(text) as { extras: { ossos: BoneData[] } }).extras;
const index = new Map(ossos.map(({ n }, i) => [n, i]));

/** Onde cada osso foi parar com a pessoa montada. */
function mounted(tilt = 0, run = 0) {
  const rig = createRig(ossos);
  const seat = {
    at: new Vector3(0.2, 1.7, -0.3),
    turn: new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), tilt),
    wide: 0.3,
  };
  rig.pose(riding({ time: 3, run, beat: 0.2, cheer: 0, look: 0 }), 0, seat);
  const spot = (name: string) => {
    const i = given(index.get(name));
    return new Vector3(...given(ossos[i]).at).applyMatrix4(
      given(rig.skeleton.bones[i]).matrixWorld,
    );
  };
  return { seat, spot };
}

describe('Asas e o que mais tem osso próprio', () => {
  const chest = given(index.get('spine01'));
  const from = given(ossos[chest]).at;
  const root: BoneData = {
    n: 'costas-asas#3/asa1.L',
    p: chest,
    at: [from[0] + 0.2, from[1] + 0.1, from[2] - 0.15],
  };
  const tip: BoneData = {
    n: 'costas-asas#3/asa2.L',
    p: ossos.length,
    at: [root.at[0] + 0.6, root.at[1] + 0.2, root.at[2]],
  };
  const spots = (pose: Pose, fold = 0) => {
    const all = [...ossos, root, tip];
    const rig = createRig(all);
    const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), fold);
    rig.pose(pose, 0, null, new Map([[root.n, turn]]));
    return [chest, ossos.length, ossos.length + 1].map((i) =>
      new Vector3(...given(all[i]).at).applyMatrix4(given(rig.skeleton.bones[i]).matrixWorld),
    ) as [Vector3, Vector3, Vector3];
  };

  it.each([
    ['sentada', sitting('left')],
    ['de braço erguido', VICTORY],
  ])('com a pessoa %s, a asa continua presa no peito', (_, pose) => {
    const [body, wing, end] = spots(pose);
    expect(wing.distanceTo(body)).toBeCloseTo(new Vector3(0.2, 0.1, -0.15).length(), 3);
    expect(end.x - wing.x).toBeGreaterThan(0.5);
  });

  it('recolhida, a ponta vai para trás', () => {
    const [, wing, end] = spots(sitting('left'), 0.85);
    expect(wing.z - end.z).toBeGreaterThan(0.35);
    expect(end.x - wing.x).toBeLessThan(0.5);
  });
});

describe('Montaria (ADR-123)', () => {
  it.each([
    [0, 0],
    [0, 1],
    [-0.8, 0],
  ])(
    'com o bicho inclinado em %f e a galope %f, a pessoa vai sentada, uma perna de cada lado',
    (tilt, run) => {
      const { seat, spot } = mounted(tilt, run);
      const hips = spot('root');
      expect(hips.distanceTo(seat.at)).toBeLessThan(0.25);
      expect(hips.y).toBeGreaterThan(seat.at.y);
      expect(spot('head').y).toBeGreaterThan(hips.y + 0.7);
      const left = spot('foot.L').x - seat.at.x;
      const right = spot('foot.R').x - seat.at.x;
      // Os pés ficam para fora das costas do bicho, e abaixo do assento.
      expect(left).toBeGreaterThan(seat.wide);
      expect(right).toBeLessThan(-seat.wide);
      for (const side of ['L', 'R']) {
        expect(spot(`foot.${side}`).y).toBeLessThan(seat.at.y - 0.5);
        const thigh = spot(`upperleg01.${side}`).distanceTo(spot(`lowerleg01.${side}`));
        const rest = (n: string) => new Vector3(...given(ossos[given(index.get(n))]).at);
        expect(thigh).toBeCloseTo(
          rest(`upperleg01.${side}`).distanceTo(rest(`lowerleg01.${side}`)),
          2,
        );
      }
      // As mãos vão à frente, juntas, nas rédeas.
      const hands = spot('wrist.L').distanceTo(spot('wrist.R'));
      expect(hands).toBeLessThan(0.75);
      expect(spot('wrist.L').z).toBeGreaterThan(hips.z + 0.2);
    },
  );
});
