// node aperta.mjs <node_modules com meshoptimizer> <pasta dos .glb> <pasta do app> [nomes…]
// Deixa as peças leves para o app: menos triângulos onde a forma não muda, posições inteiras, números guardados como diferença
// do vizinho e gzip. Quem desfaz é `desaperta`, em src/features/characters/alto/pacote.ts. Escreve também `pecas.json`, com o
// que as telas precisam saber sem abrir o arquivo: as partes e as cores de cada peça.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const [onde, entra, sai, ...so] = process.argv.slice(2);
const pede = createRequire(join(resolve(onde), 'x.js'));
const { MeshoptEncoder, MeshoptSimplifier } = await import(
  pathToFileURL(pede.resolve('meshoptimizer')).href
);
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);

const FINO = 8192;
const TIPOS = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const CONTAS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
/** Quanto a forma pode mudar, na medida do personagem (3,2 de altura), e o mínimo que fica. */
const ERRO = +(process.env.ERRO ?? 0.002);
const RESTA = +(process.env.RESTA ?? 0.3);

function le(arquivo) {
  const dado = readFileSync(arquivo);
  const fim = 20 + dado.readUInt32LE(12);
  const doc = JSON.parse(dado.subarray(20, fim).toString());
  const bin = dado.subarray(fim + 8);
  const lista = (i) => {
    const { bufferView, componentType, count, type } = doc.accessors[i];
    const { byteOffset = 0, byteLength, byteStride } = doc.bufferViews[bufferView];
    const [Tipo, c] = [TIPOS[componentType], CONTAS[type]];
    const passo = (byteStride ?? c * Tipo.BYTES_PER_ELEMENT) / Tipo.BYTES_PER_ELEMENT;
    const todos = new Tipo(
      bin.buffer.slice(bin.byteOffset + byteOffset, bin.byteOffset + byteOffset + byteLength),
    );
    const a = new Tipo(count * c);
    for (let k = 0; k < count; k += 1)
      for (let j = 0; j < c; j += 1) a[k * c + j] = todos[k * passo + j];
    return { a, c, n: count };
  };
  return { doc, bin, lista };
}

/** Tira triângulos sem mexer na beira nem nas costuras; o que cada ponto sabe (osso, sombra, cor) vai junto. */
function simplifica(tri, at, inteira) {
  if (inteira || tri.length < 900) return tri;
  const n = at.POSITION.n;
  const cor = at.COLOR_0?.a;
  const [no, uv] = [at.NORMAL.a, at.TEXCOORD_0?.a];
  const passo = 8;
  const extra = new Float32Array(n * passo);
  for (let i = 0; i < n; i += 1) {
    for (let k = 0; k < 3; k += 1) extra[i * passo + k] = no[i * 3 + k] / 127;
    if (uv) for (let k = 0; k < 2; k += 1) extra[i * passo + 3 + k] = uv[i * 2 + k] / 65535;
    if (cor)
      for (let k = 0; k < 3; k += 1) extra[i * passo + 5 + k] = cor[i * 4 + [0, 1, 3][k]] / 255;
  }
  const escala = MeshoptSimplifier.getScale(at.POSITION.a, 3);
  const [menos] = MeshoptSimplifier.simplifyWithAttributes(
    tri,
    at.POSITION.a,
    3,
    extra,
    passo,
    [0.02, 0.02, 0.02, 0.6, 0.6, 0.012, 0.012, 0.02],
    null,
    Math.floor((tri.length / 3) * RESTA) * 3,
    ERRO / escala,
    [],
  );
  return menos;
}

/** Cada número vira a diferença do anterior da mesma coluna, e os bytes de cada ordem ficam juntos: assim o gzip rende. */
function aperta(a, c) {
  const b = a.BYTES_PER_ELEMENT;
  const n = a.length / c;
  const bits = b * 8;
  const out = new Uint8Array(a.length * b);
  for (let k = 0; k < c; k += 1) {
    let antes = 0;
    for (let i = 0; i < n; i += 1) {
      const v = a[i * c + k];
      const d = ((v - antes) << (32 - bits)) >> (32 - bits);
      antes = v;
      const z = (d << 1) ^ (d >> 31);
      for (let j = 0; j < b; j += 1) out[(k * b + j) * n + i] = (z >>> (8 * j)) & 255;
    }
  }
  return out;
}
/** Triângulos: quanto falta para o maior ponto visto até ali. Em malha arrumada, quase tudo é zero ou perto disso. */
function apertaTri(tri) {
  const n = tri.length;
  const out = new Uint8Array(n * 4);
  let alto = 0;
  for (let i = 0; i < n; i += 1) {
    const d = alto - tri[i];
    if (d === 0) alto += 1;
    for (let j = 0; j < 4; j += 1) out[j * n + i] = (d >>> (8 * j)) & 255;
  }
  return out;
}

const parte = (doc, blocos, bytes) => {
  const antes = blocos.reduce((s, b) => s + b.length, 0);
  const falta = -antes & 3;
  if (falta) blocos.push(new Uint8Array(falta));
  doc.bufferViews.push({ buffer: 0, byteOffset: antes + falta, byteLength: bytes.length });
  blocos.push(bytes);
  return doc.bufferViews.length - 1;
};

function refaz(arquivo) {
  const { doc, bin, lista } = le(arquivo);
  const corpo = basename(arquivo) === 'corpo.glb';
  // Peça miúda já é leve, e nela cada triângulo é um detalhe.
  const miuda =
    doc.meshes.reduce((soma, { primitives: [p] }) => soma + doc.accessors[p.indices].count / 3, 0) <
    1600;
  const novo = { ...doc, accessors: [], bufferViews: [], meshes: [] };
  const blocos = [];
  const pacote = [];
  let [tris, antes] = [0, 0];
  const poe = (a, tipo, norm, como, limites = {}) => {
    const c = CONTAS[tipo];
    const code = Number(Object.entries(TIPOS).find(([, T]) => a instanceof T)[0]);
    const bytes =
      como === 'tri'
        ? apertaTri(a)
        : como === 'cru'
          ? new Uint8Array(a.buffer, a.byteOffset, a.byteLength)
          : aperta(a, c);
    const v = parte(novo, blocos, bytes);
    novo.accessors.push({
      bufferView: v,
      componentType: code,
      count: a.length / c,
      type: tipo,
      ...(norm && { normalized: true }),
      ...limites,
    });
    if (como !== 'cru') pacote.push([novo.accessors.length - 1, como === 'tri' ? 0 : c]);
    return novo.accessors.length - 1;
  };
  for (const malha of doc.meshes) {
    const [p] = malha.primitives;
    const at = Object.fromEntries(
      Object.entries(p.attributes).map(([k, i]) => [
        k,
        { ...lista(i), tipo: doc.accessors[i].type, norm: doc.accessors[i].normalized },
      ]),
    );
    let tri = Uint32Array.from(lista(p.indices).a);
    antes += tri.length / 3;
    // A pele dos mascotes já vem na conta certa.
    const pele = ['pelo', 'olho'].includes(doc.materials?.[p.material]?.name);
    tri = simplifica(tri, at, corpo || miuda || pele);
    if (tri.length === 0) continue;
    const n = at.POSITION.n;
    // corpo: a ordem dos pontos fica, porque as expressões e as máscaras contam com ela
    const [mapa, quantos] = corpo
      ? [Uint32Array.from({ length: n }, (_, i) => i), n]
      : MeshoptEncoder.reorderMesh(tri, true, true);
    if (corpo) tri = Uint32Array.from(lista(p.indices).a);
    tris += tri.length / 3;
    // três bytes por ponto fazem a placa de vídeo converter tudo na carga: o quarto fica vazio e não pesa no arquivo
    const largo = ({ a, c }) => (c === 3 && a instanceof Int8Array ? 4 : c);
    const leva = (item) => {
      const { a, c } = item;
      const w = largo(item);
      const b = new a.constructor(quantos * w);
      for (let i = 0; i < n; i += 1)
        if (mapa[i] !== 0xffffffff)
          for (let k = 0; k < c; k += 1) b[mapa[i] * w + k] = a[i * c + k];
      return b;
    };
    const beiras = (a) => ({
      min: [0, 1, 2].map((k) => a.reduce((m, x, i) => (i % 3 === k && x < m ? x : m), Infinity)),
      max: [0, 1, 2].map((k) => a.reduce((m, x, i) => (i % 3 === k && x > m ? x : m), -Infinity)),
    });
    const attributes = {};
    for (const [k, item] of Object.entries(at)) {
      let a = leva(item);
      if (k !== 'POSITION') {
        attributes[k] = poe(a, largo(item) === item.c ? item.tipo : 'VEC4', item.norm);
        continue;
      }
      if (!corpo)
        a = Int16Array.from(a, (x) => {
          const v = Math.round(x * FINO);
          if (Math.abs(v) > 32767)
            throw new Error(`${basename(arquivo)}: ponto longe demais (${x})`);
          return v;
        });
      attributes[k] = poe(a, item.tipo, false, corpo ? 'cru' : undefined, beiras(a));
    }
    const targets = p.targets?.map((t) => {
      const a = leva(lista(t.POSITION));
      return { POSITION: poe(a, 'VEC3', false, 'cru', beiras(a)) };
    });
    novo.meshes.push({
      ...malha,
      primitives: [
        {
          ...p,
          attributes,
          indices: poe(tri, 'SCALAR', false, 'tri'),
          ...(targets && { targets }),
        },
      ],
    });
  }
  novo.nodes = novo.meshes.map((m, i) => ({ name: m.name, mesh: i }));
  novo.scenes = [{ nodes: novo.nodes.map((_, i) => i) }];
  novo.images = doc.images?.map((im) => {
    const { byteOffset, byteLength } = doc.bufferViews[im.bufferView];
    return {
      ...im,
      bufferView: parte(novo, blocos, bin.subarray(byteOffset, byteOffset + byteLength)),
    };
  });
  if (!novo.images) delete novo.images;
  novo.extras = { ...doc.extras, pacote, ...(!corpo && { escala: FINO }) };
  const falta = -blocos.reduce((s, b) => s + b.length, 0) & 3;
  if (falta) blocos.push(new Uint8Array(falta));
  const corpo_ = Buffer.concat(blocos);
  novo.buffers = [{ byteLength: corpo_.length }];
  let texto = Buffer.from(JSON.stringify(novo));
  texto = Buffer.concat([texto, Buffer.alloc(-texto.length & 3, 32)]);
  const topo = Buffer.alloc(20);
  topo.writeUInt32LE(0x46546c67, 0);
  topo.writeUInt32LE(2, 4);
  topo.writeUInt32LE(28 + texto.length + corpo_.length, 8);
  topo.writeUInt32LE(texto.length, 12);
  topo.writeUInt32LE(0x4e4f534a, 16);
  const meio = Buffer.alloc(8);
  meio.writeUInt32LE(corpo_.length, 0);
  meio.writeUInt32LE(0x004e4942, 4);
  return { dado: Buffer.concat([topo, texto, meio, corpo_]), tris, antes, doc };
}

mkdirSync(sai, { recursive: true });
const destinoFicha = join(sai, 'pecas.json');
/** O que as telas precisam saber sem abrir a peça: as partes que ela tem, as cores e como a cabeça fica. */
const fichas = existsSync(destinoFicha) ? JSON.parse(readFileSync(destinoFicha).toString()) : {};
const TIPO_DE_TOUCA = (t) => (t.fecha ? 'fecha' : t.cinta === undefined ? 'chapeu' : 'faixa');
let soma = 0;
for (const nome of readdirSync(entra).filter(
  (f) =>
    f.endsWith('.glb') &&
    (so.length === 0 || so.some((s) => f === `${s}.glb` || (s.endsWith('-') && f.startsWith(s)))),
)) {
  const { dado, tris, antes, doc } = refaz(join(entra, nome));
  const { zonas, touca, cobre_rosto } = doc.extras;
  const usos = doc.materials.map((m) => m.extras ?? {});
  const partes = [...new Set(usos.map(({ parte }) => parte).filter(Boolean))].sort();
  const roupa = nome.startsWith('roupa-');
  /** Em que partes da roupa cada cor aparece: quem troca a calça não vê a cor da calça antiga. */
  const onde = (k) =>
    [
      ...new Set(
        usos
          .filter(({ zona, zona2, forro }) => [zona, zona2, forro].includes(k))
          .map(({ parte }) => parte),
      ),
    ].sort();
  /** No mascote, os trajes em que uma cor aparece; vazio quando ela é do próprio bicho. */
  const trajes = (k) => {
    const donos = usos
      .filter(({ zona, zona2, zona3, zona4, pele }) =>
        [zona, zona2, zona3, zona4, pele].includes(k),
      )
      .map(({ so }) => so);
    return donos.every((so) => ['coleira', 'sela', 'armadura'].includes(so))
      ? [...new Set(donos)].sort()
      : [];
  };
  const lugar = (k) => (roupa ? onde(k) : trajes(k));
  if (nome !== 'corpo.glb')
    fichas[nome.replace('.glb', '')] = {
      ...(roupa && { partes }),
      ...(zonas &&
        Object.keys(zonas).length > 0 && {
          zonas: Object.fromEntries(
            Object.entries(zonas).map(([k, z]) => [
              k,
              [z.nome, z.cor, ...(roupa || lugar(k).length > 0 ? [lugar(k).join(' ')] : [])],
            ]),
          ),
        }),
      ...(touca && { touca: TIPO_DE_TOUCA(touca) }),
      ...(cobre_rosto && { rosto: false }),
    };
  const destino = join(sai, nome.replace('.glb', '.bin'));
  writeFileSync(destino, gzipSync(dado, { level: 9 }));
  const kb = statSync(destino).size / 1024;
  soma += kb;
  console.log(
    nome.replace('.glb', ''),
    `${antes} → ${tris} triângulos`,
    `${(statSync(join(entra, nome)).size / 1024).toFixed(0)} → ${kb.toFixed(0)} KB`,
  );
}
writeFileSync(
  destinoFicha,
  `${JSON.stringify(Object.fromEntries(Object.entries(fichas).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1)}\n`,
);
console.log('total', (soma / 1024).toFixed(1), 'MB');
