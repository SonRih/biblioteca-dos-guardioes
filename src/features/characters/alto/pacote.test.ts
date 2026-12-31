import { describe, expect, it } from 'vitest';

import { loadPacked } from '../packed';
import { given } from './dado';
import { unpack } from './pacote';
import type { PieceSheet } from './pecas';

const FILES = import.meta.glob<string>(['./pecas/roupa-guardiao.bin', './pecas/corpo.bin'], {
  eager: true,
  query: '?url&inline',
  import: 'default',
});

interface Doc {
  accessors: { bufferView: number; componentType: number; count: number; max?: number[] }[];
  bufferViews: { byteOffset: number; byteLength: number }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  extras: PieceSheet;
}

describe('Peça comprimida', () => {
  it.each(Object.keys(FILES))(
    '%s volta inteira: triângulos, ossos e pesos no lugar',
    async (path) => {
      const file = unpack(await loadPacked(given(FILES[path])));
      const size = new DataView(file).getUint32(12, true);
      const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 20, size))) as Doc;
      const start = 28 + size;
      const place = (index: number) => {
        const { bufferView, count } = given(doc.accessors[index]);
        return { count, at: start + given(doc.bufferViews[bufferView]).byteOffset };
      };
      for (const { primitives } of doc.meshes) {
        const { attributes, indices } = given(primitives[0]);
        const points = place(given(attributes.POSITION)).count;
        const triangles = place(indices);
        const order = new Uint32Array(file, triangles.at, triangles.count);
        expect(triangles.count % 3).toBe(0);
        expect(Math.max(...order.subarray(0, 3000))).toBeLessThan(points);
        expect(order.reduce((most, i) => Math.max(most, i), 0)).toBe(points - 1);
        const weights = place(given(attributes.WEIGHTS_0));
        const shares = new Uint8Array(file, weights.at, weights.count * 4);
        for (let i = 0; i < weights.count; i += 97)
          expect(shares.subarray(i * 4, i * 4 + 4).reduce((sum, w) => sum + w, 0)).toBe(255);
        const joints = given(doc.accessors[given(attributes.JOINTS_0)]);
        const bones =
          joints.componentType === 5123
            ? new Uint16Array(file, place(given(attributes.JOINTS_0)).at, joints.count * 4)
            : new Uint8Array(file, place(given(attributes.JOINTS_0)).at, joints.count * 4);
        expect(Math.max(...Array.from(bones.subarray(0, 8000)))).toBeLessThan(
          doc.extras.ossos.length,
        );
      }
    },
  );
});
