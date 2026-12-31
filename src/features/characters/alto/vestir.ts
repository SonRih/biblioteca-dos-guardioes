import {
  BufferAttribute,
  BufferGeometry,
  Mesh,
  type MeshStandardMaterial,
  type Texture,
  Vector3,
} from 'three';

import type { BoneData } from '../motor/corpo';
import type { ClipLibrary, Weapon } from './clipes';
import { type BodyName, createWarp, shapeOf } from './corpos';
import { given } from './dado';
import { loader } from './figura';
import type { Light } from './luz';
import { assemble, type Part, type Sheet } from './montagem';
import type { SpringSheet, Temper } from './molas';

/**
 * Veste o corpo com peças soltas (ADR-122). Cada arquivo traz malha, pintura neutra, zonas de cor e a física dele; aqui
 * tudo vai para um esqueleto só, na proporção do corpo escolhido, e o que uma peça cobre some da que está embaixo.
 */

type Three = [number, number, number];
/** O que uma peça sabe de si, como `scripts/arte/atelie/grava.py` escreve. */
export interface PieceSheet {
  /** Os ossos que a malha usa, na ordem dos índices dela. */
  ossos: string[];
  /** Ossos que só ela tem: mechas e nós de pano. `p` é o nome do pai. */
  proprios?: { n: string; p: string; at: Three }[];
  correntes?: { ossos: string[]; ponta: Three; pai: string; tipo?: 'fita' }[];
  panos?: {
    nome: string;
    tipo: 'capa' | 'saia';
    linhas: number;
    colunas: number;
    fechada: boolean;
    ossos: string[];
    pai: string;
    rigidez: number;
    arrasto: number;
    peso: number;
    raio: number;
  }[];
  zonas?: Record<string, { nome: string; cor: string }>;
  /** Por parte: quais pontos do corpo ficam escondidos. */
  cobre?: Record<string, string>;
  armas?: Partial<Record<string, Weapon>>;
  /** Chapéu: até onde o cabelo cabe. */
  touca?: Cap;
  /** Calça e calçado: de onde até onde vai, para um entrar no outro. */
  cano?: number;
  barra?: { altura: number; larga: boolean };
  /** Onde a calça fecha na cintura, e onde a parte de cima acaba: por dentro ou por fora dela. */
  cos?: number;
  aba?: { altura: number; dentro: boolean };
}
interface Cap {
  /** O cabelo acima deste plano (`normal · p > altura`) se ajeita dentro do elipsoide. */
  normal: Three;
  altura: number;
  centro: Three;
  raio: Three;
}
export interface BodySheet {
  ossos: BoneData[];
  colisores: { n: string; a: [string, Three][]; b: [string, Three][]; r: number }[];
  cabeca: Three;
  tam: number;
  alto: number;
  olho: number;
  queixo: number;
  cores: Record<string, string>;
  pontos: number;
}
export interface Worn {
  file: string;
  /** Só estas partes do arquivo; sem isto, todas. */
  parts?: readonly string[];
  /** A cor de cada zona; o que faltar fica como a peça chegou. */
  paints?: Partial<Record<string, string>>;
}
export interface Dress {
  body: BodyName;
  pieces: readonly Worn[];
  paints: Record<'pele' | 'olhos' | 'cabelo', string>;
}
export interface PieceSource {
  file: (name: string) => Promise<ArrayBuffer>;
  clips: () => Promise<ClipLibrary>;
  /** A pintura de fio que todo cabelo divide. */
  strand: () => Promise<Texture>;
}

interface Piece<S> {
  sheet: S;
  meshes: { name: string; geometry: BufferGeometry; material: MeshStandardMaterial; morphs?: Record<string, number> }[];
}
const opened = new WeakMap<PieceSource, Map<string, Promise<Piece<unknown>>>>();

/** Abre um arquivo uma vez só; trocar de cor ou de corpo não baixa nem lê de novo. */
function openPiece<S>(source: PieceSource, name: string): Promise<Piece<S>> {
  let files = opened.get(source);
  if (!files) opened.set(source, (files = new Map()));
  let piece = files.get(name);
  if (!piece) {
    piece = source.file(name).then(async (data) => {
      const { scene, parser } = await loader.parseAsync(data, '');
      const meshes: Piece<S>['meshes'] = [];
      scene.traverse((item) => {
        if (!(item instanceof Mesh)) return;
        const { geometry, material, morphTargetDictionary } = item as Mesh;
        meshes.push({
          name: item.name,
          geometry,
          material: material as MeshStandardMaterial,
          ...(morphTargetDictionary && { morphs: morphTargetDictionary }),
        });
      });
      return { sheet: (parser.json as { extras: S }).extras, meshes };
    });
    const kept = files;
    piece.catch(() => kept.delete(name));
    files.set(name, piece);
  }
  return piece as Promise<Piece<S>>;
}

const bits = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const has = (set: Uint8Array, i: number) => ((given(set[i >> 3]) >> (i & 7)) & 1) === 1;

const SOFT: Temper = { stiff: 0.12, heavy: 0.28, drag: 0.15, spread: 0.6 };

export async function openDressed(dress: Dress, source: PieceSource, light: Light) {
  const [body, library, strand, ...pieces] = await Promise.all([
    openPiece<BodySheet>(source, 'corpo'),
    source.clips(),
    source.strand(),
    ...dress.pieces.map(({ file }) => openPiece<PieceSheet>(source, file)),
  ]);
  const base = body.sheet;
  // A pintura de fio se repete cinco vezes em volta da cabeça.
  strand.repeat.x = 5;
  const warp = createWarp(base.ossos, shapeOf(dress.body));
  const bones: BoneData[] = [...warp.bones];
  const index = new Map(bones.map(({ n }, i) => [n, i]));
  /** De quem é a proporção de cada osso: os das peças seguem o do corpo em que nascem. */
  const owner = bones.map((_, i) => i);
  const find = (name: string) => given(index.get(name));
  const cap = pieces.map(({ sheet }) => sheet.touca).find(Boolean);

  // ------------------------------------------------------------ o que fica escondido
  const worn = pieces.map((piece, i) => {
    const { parts } = given(dress.pieces[i]);
    return { ...piece, own: given(dress.pieces[i]), wears: (part: string) => !parts || parts.includes(part) };
  });
  const hidden = worn.flatMap(({ sheet, wears }) =>
    Object.entries(sheet.cobre ?? {}).flatMap(([part, set]) => (wears(part) ? [bits(set)] : [])),
  );
  const shoe = worn.find(({ sheet, wears }) => sheet.cano !== undefined && wears('pes'))?.sheet;
  const legs = worn.find(({ sheet, wears }) => sheet.barra !== undefined && wears('baixo'))?.sheet;
  const top = worn.find(({ sheet, wears }) => sheet.aba !== undefined && wears('cima'))?.sheet;
  /** Calça justa entra na bota; calça larga cai por cima dela. A blusa entra na calça, ou a cobre. */
  const tucked = (part: string, y: number) => {
    if (top?.aba && legs?.cos !== undefined) {
      if (top.aba.dentro ? part === 'cima' && y < legs.cos - 0.02 : part === 'baixo' && y > top.aba.altura + 0.05)
        return true;
    }
    if (!shoe?.cano || !legs?.barra || shoe.cano <= legs.barra.altura) return false;
    return legs.barra.larga
      ? part === 'pes' && y > legs.barra.altura + 0.05
      : part === 'baixo' && y < shoe.cano - 0.05;
  };

  const parts: Part[] = [];
  const add = (
    mesh: Piece<unknown>['meshes'][number],
    joint: (local: number) => number,
    skip: ((a: number, b: number, c: number) => boolean) | null,
    more: Partial<Part>,
    shape?: (spots: Float32Array) => void,
  ) => {
    const from = mesh.geometry;
    const geometry = new BufferGeometry();
    for (const [name, item] of Object.entries(from.attributes))
      if (name !== '_id') geometry.setAttribute(name, item);
    const locals = from.getAttribute('skinIndex');
    const weights = from.getAttribute('skinWeight');
    const skin = new Uint16Array(locals.count * 4);
    const lead = new Uint16Array(locals.count * 4);
    const share = new Float32Array(locals.count * 4);
    for (let i = 0; i < locals.count; i += 1)
      for (let k = 0; k < 4; k += 1) {
        const w = weights.getComponent(i, k);
        const bone = w ? joint(locals.getComponent(i, k)) : 0;
        skin[i * 4 + k] = bone;
        lead[i * 4 + k] = given(owner[bone]);
        share[i * 4 + k] = w;
      }
    geometry.setAttribute('skinIndex', new BufferAttribute(skin, 4));
    const at = from.getAttribute('position');
    const spots = Float32Array.from({ length: at.count * 3 }, (_, i) => at.getComponent(Math.floor(i / 3), i % 3));
    shape?.(spots);
    if (!warp.plain) {
      const no = from.getAttribute('normal');
      const ways = Float32Array.from({ length: no.count * 3 }, (_, i) => no.getComponent(Math.floor(i / 3), i % 3));
      warp.move(spots, ways, lead, share, 1);
      geometry.setAttribute('normal', new BufferAttribute(ways, 3));
    }
    geometry.setAttribute('position', new BufferAttribute(spots, 3));
    const order = given(from.index);
    if (skip) {
      const kept: number[] = [];
      for (let i = 0; i < order.count; i += 3) {
        const [a, b, c] = [order.getX(i), order.getX(i + 1), order.getX(i + 2)];
        if (!skip(a, b, c)) kept.push(a, b, c);
      }
      if (kept.length === 0) return;
      geometry.setIndex(kept);
    } else geometry.setIndex(order);
    if (mesh.morphs) {
      geometry.morphAttributes = from.morphAttributes;
      geometry.morphTargetsRelative = true;
    }
    parts.push({ geometry, material: mesh.material, ...(mesh.morphs && { morphs: mesh.morphs }), ...more });
  };

  for (const mesh of body.meshes) {
    const ids = mesh.geometry.getAttribute('_id') as BufferAttribute | undefined;
    const covered = (i: number) => hidden.some((set) => has(set, given(ids).getX(i)));
    const { zona } = mesh.material.userData as { zona?: string };
    add(
      mesh,
      (local) => local,
      ids && mesh.name.startsWith('corpo') ? (a, b, c) => covered(a) && covered(b) && covered(c) : null,
      zona ? { zone: zona } : {},
    );
  }

  const springs: SpringSheet = { correntes: [], panos: [], colisores: [] };
  const armas: Partial<Record<string, Weapon>> = {};
  const paints: [string, string][] = Object.entries(dress.paints);
  paints.push(['sobrancelha', dress.paints.cabelo]);
  worn.forEach(({ sheet, meshes, own, wears }, order) => {
    const tag = `${own.file}#${String(order)}`;
    for (const { n, p, at } of sheet.proprios ?? []) {
      const parent = index.get(`${tag}/${p}`) ?? find(p);
      const lead = given(owner[parent]);
      const spot = cap && n.startsWith('mecha') ? squeeze(cap, at) : at;
      index.set(`${tag}/${n}`, bones.length);
      bones.push({ n: `${tag}/${n}`, p: parent, at: warp.spot(spot, lead).toArray() as Three });
      owner.push(lead);
    }
    const joint = (name: string) => index.get(`${tag}/${name}`) ?? find(name);
    const locals = sheet.ossos.map(joint);
    for (const { ossos, ponta, pai, tipo } of sheet.correntes ?? []) {
      const lead = given(owner[joint(pai)]);
      springs.correntes.push({
        ossos: ossos.map(joint),
        ponta: warp.spot(cap && !tipo ? squeeze(cap, ponta) : ponta, lead).toArray() as Three,
        pai: joint(pai),
        ...(tipo && { tipo }),
      });
    }
    for (const { ossos, pai, ...cloth } of sheet.panos ?? [])
      springs.panos.push({ ...cloth, ossos: ossos.map(joint), pai: joint(pai) });
    Object.assign(armas, sheet.armas);
    for (const [zone, { cor }] of Object.entries(sheet.zonas ?? {}))
      paints.push([`${tag}/${zone}`, own.paints?.[zone] ?? cor]);
    for (const mesh of meshes) {
      const {
        parte = '',
        zona,
        zona2,
        forro,
        so,
      } = mesh.material.userData as Record<
        'parte' | 'zona' | 'zona2' | 'forro' | 'so',
        string | undefined
      >;
      if (parte && !wears(parte)) continue;
      if (so && so !== dress.body) continue;
      const lock = mesh.material.name === 'mecha';
      const at = mesh.geometry.getAttribute('position');
      const inside = (i: number) => tucked(parte, at.getY(i));
      if (lock) mesh.material.map = strand;
      const hair = lock && zona === undefined;
      add(
        mesh,
        (local) => given(locals[local]),
        ['pes', 'baixo', 'cima'].includes(parte) ? (a, b, c) => inside(a) && inside(b) && inside(c) : null,
        {
          dyed: !lock,
          zone: hair ? 'cabelo' : `${tag}/${String(zona)}`,
          ...(zona2 && { zone2: `${tag}/${zona2}` }),
          ...(forro && { lining: `${tag}/${forro}` }),
        },
        cap && hair
          ? (spots) => {
              for (let i = 0; i < spots.length; i += 3) {
                const p = squeeze(cap, [given(spots[i]), given(spots[i + 1]), given(spots[i + 2])]);
                spots.set(p, i);
              }
            }
          : undefined,
      );
    }
  });
  for (const { n, a, b, r } of base.colisores) {
    const place = (ends: [string, Three][]) =>
      ends.map(([bone, at]): [number, Three] => [find(bone), warp.spot(at, find(bone)).toArray() as Three]);
    springs.colisores.push({ n, a: place(a), b: place(b), r: r * warp.girth(find(given(a[0])[0])) });
  }

  const head = find('head');
  const sheet: Sheet = {
    ossos: bones,
    armas,
    molas: springs,
    cabeca: warp.spot(base.cabeca, head).toArray() as Three,
    alto: warp.spot([0, base.alto, 0], head).y,
    olho: warp.spot([0, base.olho, 0], head).y,
  };
  const figure = assemble({ sheet, library, parts, role: 'guardiao-m', temper: SOFT, light });
  for (const [zone, color] of paints) figure.tint(zone, color);
  return figure;
}

/** O cabelo que passaria do chapéu se ajeita dentro dele. */
function squeeze({ normal, altura, centro, raio }: Cap, at: Three): Three {
  const p = new Vector3(...at);
  const over = p.dot(new Vector3(...normal)) - altura;
  if (over <= 0) return at;
  const d = p.clone().sub(new Vector3(...centro));
  const size = new Vector3(d.x / raio[0], d.y / raio[1], d.z / raio[2]).length();
  if (size <= 1) return at;
  const k = Math.min(over / 0.05, 1);
  return p
    .lerp(d.multiplyScalar(0.97 / size).add(new Vector3(...centro)), k)
    .toArray() as Three;
}
