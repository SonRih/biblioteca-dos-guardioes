import { type BufferAttribute, type BufferGeometry, Vector3 } from 'three';

import type { BoneData } from './corpo';
import { given } from './dado';
import type { SpringSheet } from './molas';
import type { Part } from './montagem';
import type { PieceSheet } from './pecas';

/** O que fica por baixo do quê quando a pessoa junta peças de roupas diferentes (ADR-122). */

/** Quanto a calça e o sapato recuam quando há saia por cima, e uma peça quando a outra a cobre na cintura. */
const UNDER = { skirt: 0.05, waist: 0.012, boot: 0.03, cape: -0.035, ornament: -0.03 };
const LIMBS = [
  ['coxa', /^upperleg/],
  ['canela', /^lowerleg/],
  ['pe', /^foot/],
] as const;

export interface Outer {
  shoe?: PieceSheet | undefined;
  legs?: PieceSheet | undefined;
  top?: PieceSheet | undefined;
  /** Há saia, manto ou casaco comprido. */
  skirts: boolean;
}

/** Calça justa entra na bota; calça larga cai por cima dela. A blusa entra na calça, ou a cobre. */
export function tucked({ shoe, legs, top }: Outer, part: string, y: number): boolean {
  if (top?.aba && legs?.cos !== undefined) {
    if (
      top.aba.dentro
        ? part === 'cima' && y < legs.cos - 0.02
        : part === 'baixo' && y > top.aba.altura + 0.05
    )
      return true;
  }
  if (!shoe?.cano || !legs?.barra || shoe.cano <= legs.barra.altura) return false;
  return legs.barra.larga
    ? part === 'pes' && y > legs.barra.altura + 0.05
    : part === 'baixo' && y < shoe.cano - 0.05;
}

/** Quanto cada parte recua por causa das outras que a pessoa vestiu. */
export function sinkOf({ shoe, legs, top, skirts }: Outer, part: string): number {
  if (part === 'pescoco' || part === 'pulso') return UNDER.ornament;
  let sum = part === 'costas' ? UNDER.cape : 0;
  if (skirts && (part === 'baixo' || part === 'pes')) sum += UNDER.skirt;
  if (top?.aba && part === (top.aba.dentro ? 'cima' : 'baixo')) sum += UNDER.waist;
  if (shoe?.cano && legs?.barra) {
    const into = !legs.barra.larga && shoe.cano > legs.barra.altura;
    if (part === (into ? 'baixo' : 'pes')) sum += UNDER.boot;
  }
  return sum;
}

/** Quem fica sempre atrás da calça, por mais que ela recue: a pele da perna. */
export const skinSink = (outer: Outer) => Math.max(1, sinkOf(outer, 'baixo') / UNDER.skirt + 0.4);

/** Se alguma parte desta malha anda com os nós de uma saia. */
export function hangs(
  geometry: BufferGeometry,
  locals: readonly number[],
  hung: ReadonlySet<number>,
) {
  const [skin, share] = [geometry.getAttribute('skinIndex'), geometry.getAttribute('skinWeight')];
  for (let i = 0; i < skin.count; i += 1)
    for (let k = 0; k < 4; k += 1)
      if (share.getComponent(i, k) && hung.has(given(locals[skin.getComponent(i, k)]))) return true;
  return false;
}

/** A grossura das pernas com o que a pessoa vestiu, em cima e embaixo de cada volume: é dela que a saia desvia. */
export function thicken(
  volumes: SpringSheet['colisores'],
  parts: readonly Part[],
  bones: readonly BoneData[],
) {
  const p = new Vector3();
  for (const volume of volumes) {
    const limb = LIMBS.find(([name]) => volume.n.startsWith(name));
    if (!limb) continue;
    const side = volume.n.slice(-2);
    const [from, to] = [volume.a, volume.b].map((ends) => new Vector3(...given(ends[0])[1]));
    const way = given(to).clone().sub(given(from));
    const found: [number[], number[]] = [[], []];
    for (const { geometry, skirt } of parts) {
      if (skirt) continue;
      const [spots, skin, share] = (['position', 'skinIndex', 'skinWeight'] as const).map((name) =>
        geometry.getAttribute(name),
      ) as [BufferAttribute, BufferAttribute, BufferAttribute];
      for (const i of new Set(given(geometry.index).array)) {
        let most = 0;
        for (let k = 1; k < 4; k += 1)
          if (share.getComponent(i, k) > share.getComponent(i, most)) most = k;
        const { n } = given(bones[skin.getComponent(i, most)]);
        if (!limb[1].test(n) || !n.endsWith(side)) continue;
        p.fromBufferAttribute(spots, i).sub(given(from));
        const k = p.dot(way) / way.lengthSq();
        if (k < 0.12 || k > 1) continue;
        found[k < 0.55 ? 0 : 1].push(p.addScaledVector(way, -k).length());
      }
    }
    const thick = found.map((list) => {
      list.sort((a, b) => a - b);
      return list[Math.floor(list.length * 0.96)];
    });
    const [r0, r1] = thick;
    if (r0 !== undefined && r1 !== undefined) volume.r = [r0, r1];
  }
}
