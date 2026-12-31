import { describe, expect, it } from 'vitest';

import { gearsOf, petKind, PETS, type PetName } from '../../../domain/characters/pets';
import { loadPacked } from '../packed';
import { createMotion, type Feat } from './andar';
import { createFrame, type CreatureSheet } from './criatura';
import creatures from './criaturas/pecas.json';
import { given } from './dado';
import { unpack } from './pacote';

const FILES = import.meta.glob<string>('./criaturas/*.bin', {
  eager: true,
  query: '?url&inline',
  import: 'default',
});
const PHOTOS = new Set(
  Object.keys(import.meta.glob('../fotos/mascotes/*.webp', { query: '?url&no-inline' })).map(
    (path) => path.slice('../fotos/mascotes/'.length, -5),
  ),
);
async function sheetOf(name: PetName): Promise<CreatureSheet> {
  const file = unpack(await loadPacked(given(FILES[`./criaturas/${name}.bin`])));
  const size = new DataView(file).getUint32(12, true);
  const text = new TextDecoder().decode(new Uint8Array(file, 20, size));
  return (JSON.parse(text) as { extras: CreatureSheet }).extras;
}
const NAMES = PETS.map(({ value }) => value);
const STEP = 1 / 60;

describe('Criaturas (ADR-123)', () => {
  it('todo mascote tem modelo, cores e a foto de cada fase, e nada sobra', () => {
    const files = Object.keys(FILES).map((path) => path.slice('./criaturas/'.length, -4));
    expect(files.sort()).toEqual([...NAMES].sort());
    expect(Object.keys(creatures).sort()).toEqual([...NAMES].sort());
    const photos = NAMES.flatMap((name) => [
      name,
      ...[1, 2, 3, 4].map((n) => `${name}-${String(n)}`),
    ]);
    expect([...PHOTOS].sort()).toEqual(photos.sort());
  });

  it.each(NAMES)('%s: a ficha combina com o que as telas prometem', async (name) => {
    const { trajes = [], sela, ossos } = await sheetOf(name);
    expect([...trajes].sort()).toEqual([...gearsOf(name)].sort());
    expect(Boolean(sela)).toBe(petKind(name).mount);
    if (petKind(name).flies) expect(ossos.some(({ n }) => n === 'asa1.L')).toBe(true);
    // O pai de cada osso vem antes dele: o corpo é montado numa passada só.
    ossos.forEach(({ p }, i) => {
      expect(p).toBeLessThan(i);
    });
  });

  it.each(NAMES)('%s: cresce com os pés no chão', async (name) => {
    const sheet = await sheetOf(name);
    const frame = createFrame(sheet);
    const feet = frame.joints.filter(({ kind }) => kind === 'pata' || kind === 'pe');
    const chest = frame.find('peito') ?? given(frame.joints[0]);
    let before = 0;
    for (const age of [0, 0.35, 0.65, 1]) {
      frame.grow(age);
      const soles = feet.map(({ home, at, size }) => home.y - at.y * size.y);
      if (sheet.tipo !== 'voa' && soles.length > 0) expect(Math.min(...soles)).toBeCloseTo(0, 5);
      const high = chest.home.y - Math.min(0, ...soles);
      expect(high).toBeGreaterThanOrEqual(before);
      before = high * 0.98;
    }
  });

  it.each(['lobo', 'pegaso', 'raptor', 'jabuti'] as const)(
    '%s: andando, o pé que está no chão não escorrega',
    async (name) => {
      const sheet = await sheetOf(name);
      const frame = createFrame(sheet);
      frame.grow(1);
      const motion = createMotion(frame, sheet);
      const speed = motion.speed(1);
      const paws = motion.legs.map(({ chain }) => chain[3]);
      const last = paws.map(({ spot }) => spot.clone());
      const slips: number[] = [];
      for (let i = 0; i < 240; i += 1) {
        motion.step(20 + i * STEP, STEP, { go: 1 });
        paws.forEach(({ spot, home }, k) => {
          const was = given(last[k]);
          const planted = Math.max(spot.y, was.y) < home.y + 0.004;
          // No chão, a pata anda para trás na mesma velocidade em que o corpo vai para a frente.
          if (i > 30 && planted) slips.push(Math.abs((was.z - spot.z) / STEP - speed));
          expect(spot.y).toBeGreaterThan(home.y - 0.02);
          was.copy(spot);
        });
      }
      expect(slips.length).toBeGreaterThan(200);
      slips.sort((a, b) => a - b);
      expect(given(slips[Math.floor(slips.length * 0.9)])).toBeLessThan(speed * 0.12);
    },
  );

  it('nenhum gesto desmonta o corpo: os ossos ficam no comprimento deles', async () => {
    const feats: Feat[] = [
      'olha',
      'senta',
      'deita',
      'sacode',
      'pula',
      'chama',
      'empina',
      'espreguica',
    ];
    for (const name of ['gato', 'cervo', 'corvo', 'raptor', 'robo'] as const) {
      const sheet = await sheetOf(name);
      const frame = createFrame(sheet);
      frame.grow(0.5);
      const motion = createMotion(frame, sheet);
      const fly = petKind(name).flies ? 1 : 0;
      for (const feat of feats)
        for (let i = 0; i < 90; i += 3) {
          motion.step(5 + i * STEP, STEP * 3, {
            go: 0,
            fly,
            feat: { name: feat, at: i * STEP, long: 1.5 },
          });
          for (const { spot, home, parent } of frame.joints) {
            expect(Number.isFinite(spot.x + spot.y + spot.z)).toBe(true);
            if (!parent) continue;
            const long = home.distanceTo(parent.home);
            expect(Math.abs(spot.distanceTo(parent.spot) - long)).toBeLessThan(0.05 + long * 0.35);
          }
        }
    }
  });
});
