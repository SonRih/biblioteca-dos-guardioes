import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

import { createRig } from './corpo';
import { loadPacked } from '../packed';
import { ACTS, createActor, type Act } from './atos';
import { ROLES } from './papeis';
import { createClips, type ClipLibrary } from './clipes';
import { given } from './dado';
import type { Sheet } from './montagem';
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

type Caped = 'alvorada' | 'vazio';
/** Roda a figura como o palco faz, começando em pé e assentada. */
function stage(name: Caped, turn: (time: number) => number = () => 0.2) {
  const sheet = given(sheets[`./modelos/${name}.json`]);
  const rig = createRig(sheet.ossos);
  const springs = createSprings(rig.skeleton, sheet.ossos, sheet.molas, TEMPERS[name]);
  const actor = createActor(ROLES[name], createClips(library, sheet.ossos, sheet.armas));
  const air = new Vector3();
  let time = 9;
  const step = (seconds: number) => {
    time += seconds;
    const moment = actor.at(time);
    const angle = turn(time - 10) + moment.yaw;
    rig.play(moment.frame, angle, moment.grips);
    air.set(-Math.sin(angle), 0, -Math.cos(angle)).multiplyScalar(moment.wind);
    springs.step(seconds, air, angle);
    return springs.ahead();
  };
  for (let i = 0; i < 30; i += 1) step(1 / 30);
  return {
    step,
    play: (act: Act | 'queda') => {
      actor.play(act, time);
    },
    /** Todo osso tem um lugar? */
    whole: () =>
      rig.skeleton.bones.every(({ matrixWorld }) => matrixWorld.elements.every(Number.isFinite)),
    /** A ponta do meio da barra. */
    hem: () => {
      const { linhas, colunas, ossos } = given(sheet.molas.panos[0]);
      const bone = given(ossos[(linhas - 1) * colunas + Math.floor(colunas / 2)]);
      return new Vector3(...given(sheet.ossos[bone]).at).applyMatrix4(
        given(rig.skeleton.bones[bone]).matrixWorld,
      );
    },
  };
}

/** Quanto a capa chegou a passar do meio do corpo, para a frente, em quatro segundos. */
function farthest(name: Caped, act: Act | null, turn: (time: number) => number, fps: number) {
  const { step, play } = stage(name, turn);
  if (act) play(act);
  return Math.max(...Array.from({ length: 4 * fps }, () => step(1 / fps)));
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

  it('quem cai do alto não perde nem o cabelo nem a capa, em nenhum instante', () => {
    for (const name of ['alvorada', 'vazio'] as const) {
      const { step, play, whole } = stage(name);
      play('queda');
      // O primeiro instante é o do próprio pedido: o tempo ainda não andou.
      for (const seconds of [0, ...Array.from({ length: 60 }, () => 1 / 30)]) {
        step(seconds);
        expect(whole()).toBe(true);
      }
    }
  });

  it('quem volta de outra aba encontra a capa caída, e não aberta', () => {
    for (const name of ['alvorada', 'vazio'] as const) {
      const { step, hem } = stage(name);
      for (let i = 0; i < 90; i += 1) step(1 / 30);
      const before = hem();
      step(8);
      expect(hem().distanceTo(before)).toBeLessThan(0.15);
    }
  });
});
