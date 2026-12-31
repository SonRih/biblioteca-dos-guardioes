import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

import { createRig } from '../motor/corpo';
import { loadPacked } from '../packed';
import { ACTS, createActor, type Act } from './atos';
import { createClips, type ClipLibrary } from './clipes';
import { given } from './dado';
import type { Sheet } from './figura';
import { createSprings, TEMPERS } from './molas';

const sheets = import.meta.glob<Sheet>('./modelos/*.json', { eager: true, import: 'default' });
const clips = import.meta.glob<string>('./modelos/movimentos.bin', {
  eager: true,
  query: '?url&inline',
  import: 'default',
});
const library = JSON.parse(
  new TextDecoder().decode(await loadPacked(given(clips['./modelos/movimentos.bin']))),
) as ClipLibrary;

/** Roda a figura como o palco faz e devolve quanto a capa chegou a passar do meio do corpo, para a frente. */
function farthest(
  name: 'alvorada' | 'vazio',
  act: Act | null,
  turn: (time: number) => number,
  fps: number,
) {
  const sheet = given(sheets[`./modelos/${name}.json`]);
  const rig = createRig(sheet.ossos);
  const springs = createSprings(rig.skeleton, sheet.ossos, sheet.molas, TEMPERS[name]);
  const actor = createActor(name, createClips(library, sheet.ossos, sheet.armas));
  const air = new Vector3();
  let time = 9;
  const step = () => {
    time += 1 / fps;
    const moment = actor.at(time);
    const angle = turn(time - 10) + moment.yaw;
    rig.play(moment.frame, angle, 1 / fps, [0, 0], moment.grips);
    air.set(-Math.sin(angle), 0, -Math.cos(angle)).multiplyScalar(moment.wind);
    springs.step(1 / fps, air, angle);
    return springs.ahead();
  };
  for (let i = 0; i < fps; i += 1) step();
  if (act) actor.play(act, time);
  return Math.max(...Array.from({ length: 4 * fps }, step));
}

const TURNS = {
  'olhando de frente': () => 0.2,
  'girando sem parar': (time: number) => 0.2 + Math.max(time, 0) * 9,
  'virado de uma vez': (time: number) => (time > 0.5 ? 0.2 + Math.PI : 0.2),
};

describe('a capa fica sempre nas costas', () => {
  // O tronco tem uns 25 centímetros para cada lado do meio: três centímetros ainda são dentro da roupa.
  for (const name of ['alvorada', 'vazio'] as const)
    for (const act of [null, ...ACTS])
      it(`${name}, ${act ?? 'parado'}`, () => {
        for (const turn of Object.values(TURNS)) {
          expect(farthest(name, act, turn, 30)).toBeLessThan(0.03);
        }
        // Aparelho que engasga.
        expect(farthest(name, act, TURNS['olhando de frente'], 8)).toBeLessThan(0.03);
      });
});
