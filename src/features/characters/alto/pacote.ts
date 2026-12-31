import { given } from './dado';

/**
 * As peças montáveis viajam com os números guardados como diferença do vizinho, e os bytes de cada ordem juntos: assim o gzip
 * rende bem mais (`scripts/arte/atelie/aperta.mjs`). Aqui eles voltam ao lugar, e o que sai é um GLB comum.
 */
interface Packed {
  accessors: { bufferView: number; componentType: number; count: number }[];
  bufferViews: { byteOffset: number; byteLength: number }[];
  /** Cada lista apertada e quantas colunas ela tem; zero são os triângulos. */
  extras: { pacote?: [accessor: number, columns: number][] };
}
/** Bytes de cada número, pelo código do glTF. */
const BYTES: Partial<Record<number, number>> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4 };
const HEAD = 20;

function columns(from: Uint8Array, to: Uint8Array, width: number, size: number, count: number) {
  for (let column = 0; column < width; column += 1) {
    let last = 0;
    const low = column * size * count;
    for (let i = 0; i < count; i += 1) {
      let packed = given(from[low + i]);
      if (size === 2) packed |= given(from[low + count + i]) << 8;
      last += (packed >>> 1) ^ -(packed & 1);
      const at = (i * width + column) * size;
      to[at] = last;
      if (size === 2) to[at + 1] = last >> 8;
    }
  }
}

function triangles(from: Uint8Array, to: Uint32Array) {
  const count = to.length;
  let high = 0;
  for (let i = 0; i < count; i += 1) {
    let behind = 0;
    for (let byte = 0; byte < 4; byte += 1) behind |= given(from[byte * count + i]) << (8 * byte);
    to[i] = high - behind;
    if (behind === 0) high += 1;
  }
}

export function unpack(file: ArrayBuffer): ArrayBuffer {
  const end = HEAD + new DataView(file).getUint32(12, true);
  const text = new TextDecoder().decode(new Uint8Array(file, HEAD, end - HEAD));
  const { accessors, bufferViews, extras } = JSON.parse(text) as Packed;
  for (const [index, width] of extras.pacote ?? []) {
    const { bufferView, componentType, count } = given(accessors[index]);
    const { byteOffset, byteLength } = given(bufferViews[bufferView]);
    const start = end + 8 + byteOffset;
    const packed = new Uint8Array(file.slice(start, start + byteLength));
    if (width === 0) triangles(packed, new Uint32Array(file, start, count));
    else
      columns(
        packed,
        new Uint8Array(file, start, byteLength),
        width,
        given(BYTES[componentType]),
        count,
      );
  }
  return file;
}
