import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Mesh,
  MeshStandardMaterial,
  type Texture,
  Vector2,
  Vector3,
} from 'three';

import type { BoneData } from '../motor/corpo';
import type { ClipLibrary, Weapon } from './clipes';
import { type BodyName, createWarp, shapeOf } from './corpos';
import { given } from './dado';
import { loader } from './figura';
import type { Light } from './luz';
import { assemble, type Edges, type Part, type Sheet, type Wing } from './montagem';
import { type HandSheet, roleFor } from './papeis';
import { type Cap, press, tucksAway } from './touca';
import type { SpringSheet, Temper } from './molas';
import {
  browPaint,
  facePaints,
  faceUv,
  GLINT,
  type MarkName,
  type Paint,
  paintTexture,
  pupilPaint,
} from './marcas';
import { browHeight, EYE_SHAPES, type Face, MOUTH_SHAPES, shapeFace } from './rosto';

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
  /** O que ela é na mão, e onde ficam o fio da lâmina e a boca do cano. */
  mao?: HandSheet & { fio?: [Three, Three]; boca?: { de: Three; ate: Three } };
  /** Asas: os ossos de cada uma, da raiz à ponta. */
  asas?: { ossos: string[]; lado: 1 | -1 }[];
  /** Chapéu, faixa ou fone: até onde o cabelo cabe. */
  touca?: Cap;
  /** Calça e calçado: de onde até onde vai, para um entrar no outro. */
  cano?: number;
  barra?: { altura: number; larga: boolean };
  /** Onde a calça fecha na cintura, e onde a parte de cima acaba: por dentro ou por fora dela. */
  cos?: number;
  aba?: { altura: number; dentro: boolean };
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
  face: Omit<Face, 'soft'> & {
    mark: MarkName;
    markColor: string;
    /** Barba por fazer: é pintada, não tem fio solto. */
    stubble: boolean;
  };
}
export interface PieceSource {
  file: (name: string) => Promise<ArrayBuffer>;
  clips: () => Promise<ClipLibrary>;
  /** A pintura de fio que todo cabelo divide. */
  strand: () => Promise<Texture>;
}

interface Piece<S> {
  sheet: S;
  meshes: {
    name: string;
    geometry: BufferGeometry;
    material: MeshStandardMaterial;
    morphs?: Record<string, number>;
  }[];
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

/** Um triângulo só some quando os três pontos somem. */
const every = (test: (i: number) => boolean) => (a: number, b: number, c: number) =>
  test(a) && test(b) && test(c);
const bits = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const has = (set: Uint8Array, i: number) => ((given(set[i >> 3]) >> (i & 7)) & 1) === 1;

const SOFT: Temper = { stiff: 0.12, heavy: 0.28, drag: 0.15, spread: 0.6 };
/** Quanto a calça e o sapato recuam quando há saia por cima, e uma peça quando a outra a cobre na cintura. */
const UNDER = { skirt: 0.05, waist: 0.012, boot: 0.03, cape: -0.035, ornament: -0.03 };
/** O desenho na pele fica um fio de cabelo acima dela. */
const LAYER = 0.0012;
/** A que distância da perna a saia fica. */
const SKIRT_ROOM = 0.018;
const LIMBS = [
  ['coxa', /^upperleg/],
  ['canela', /^lowerleg/],
  ['pe', /^foot/],
] as const;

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
  const caps = pieces.flatMap(({ sheet }) => sheet.touca ?? []);
  const fit = (at: Three) => caps.reduce((spot, cap) => press(cap, spot), at);

  // ------------------------------------------------------------ o que fica escondido
  const worn = pieces.map((piece, i) => {
    const { parts } = given(dress.pieces[i]);
    return {
      ...piece,
      own: given(dress.pieces[i]),
      wears: (part: string) => !parts || parts.includes(part),
    };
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
  };

  const skirts = worn.some(
    ({ sheet, meshes, wears }) =>
      sheet.panos?.some(({ tipo }) => tipo === 'saia') &&
      meshes.some(({ material }) => wears((material.userData as { parte?: string }).parte ?? '')),
  );
  /** Quanto cada parte recua por causa das outras que a pessoa vestiu. */
  const sinks = (part: string) => {
    if (part === 'pescoco' || part === 'pulso') return UNDER.ornament;
    let sum = part === 'costas' ? UNDER.cape : 0;
    if (skirts && (part === 'baixo' || part === 'pes')) sum += UNDER.skirt;
    if (top?.aba && part === (top.aba.dentro ? 'cima' : 'baixo')) sum += UNDER.waist;
    if (shoe?.cano && legs?.barra) {
      const into = !legs.barra.larga && shoe.cano > legs.barra.altura;
      if (part === (into ? 'baixo' : 'pes')) sum += UNDER.boot;
    }
    return sum;
  };

  const springs: SpringSheet = {
    correntes: [],
    panos: [],
    colisores: base.colisores.map(({ n, a, b, r }) => {
      const place = (ends: [string, Three][]) =>
        ends.map(([bone, at]): [number, Three] => [
          find(bone),
          warp.spot(at, find(bone)).toArray() as Three,
        ]);
      return { n, a: place(a), b: place(b), r: r * warp.girth(find(given(a[0])[0])) };
    }),
  };

  const parts: Part[] = [];
  /** Os nós de saia, entre todos os ossos. */
  const hung = new Set<number>();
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
    if (more.skirt) {
      const hang = Float32Array.from({ length: locals.count }, (_, i) => {
        let sum = 0;
        for (let k = 0; k < 4; k += 1)
          if (hung.has(given(skin[i * 4 + k]))) sum += given(share[i * 4 + k]);
        return sum;
      });
      geometry.setAttribute('saia', new BufferAttribute(hang, 1));
    }
    const at = from.getAttribute('position');
    const spots = Float32Array.from({ length: at.count * 3 }, (_, i) =>
      at.getComponent(Math.floor(i / 3), i % 3),
    );
    shape?.(spots);
    if (!warp.plain) {
      const no = from.getAttribute('normal');
      const ways = Float32Array.from({ length: no.count * 3 }, (_, i) =>
        no.getComponent(Math.floor(i / 3), i % 3),
      );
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
    parts.push({
      geometry,
      material: mesh.material,
      ...(mesh.morphs && { morphs: mesh.morphs }),
      ...more,
    });
  };

  const face: Face = { ...dress.face, soft: dress.body === 'f' };
  const eye = EYE_SHAPES[face.eyes];
  /** Põe no lugar as feições escolhidas numa malha do rosto. */
  const mould = (mesh: Piece<unknown>['meshes'][number], part = mesh.name) => {
    const shapes = Object.entries(mesh.morphs ?? {}).map(([name, i]) => ({
      name,
      at: given(mesh.geometry.morphAttributes.position?.[i]) as BufferAttribute,
    }));
    return (spots: Float32Array) => {
      shapeFace(spots, part, shapes, face);
    };
  };
  /** Uma camada de desenho por cima de uma malha do rosto. */
  const paintOver = (mesh: Piece<unknown>['meshes'][number], paint: Paint, order: number) => {
    const material = new MeshStandardMaterial({ transparent: true, map: paintTexture(paint) });
    material.name = mesh.material.name;
    material.userData = { ordem: order };
    const from = mesh.geometry;
    const [at, no] = [from.getAttribute('position'), from.getAttribute('normal')];
    const flat = new Float32Array(at.count * 2);
    // A faixa da sobrancelha é esticada; o desenho nela continua na medida.
    const tall = mesh.name === 'sobrancelha' ? browHeight : (y: number) => y;
    for (let i = 0; i < at.count; i += 1) flat.set(faceUv(at.getX(i), tall(at.getY(i))), i * 2);
    const sheet = from.clone();
    sheet.setAttribute('uv', new BufferAttribute(flat, 2));
    const skin = mesh.name.startsWith('rosto');
    const behind = (i: number) => no.getZ(i) < 0.12;
    const place = mould(mesh);
    add(
      { ...mesh, geometry: sheet, material },
      (local) => local,
      skin ? (a, b, c) => behind(a) || behind(b) || behind(c) : null,
      paint.tint ? { zone: paint.tint } : {},
      (spots) => {
        place(spots);
        for (let i = 0; i < at.count; i += 1)
          for (let k = 0; k < 3; k += 1)
            spots[i * 3 + k] = given(spots[i * 3 + k]) + no.getComponent(i, k) * LAYER;
      },
    );
  };

  /** Quem fica sempre atrás da calça, por mais que ela recue: a pele da perna. */
  const skinSink = new Vector2(0, Math.max(1, sinks('baixo') / UNDER.skirt + 0.4));
  for (const mesh of body.meshes) {
    const ids = mesh.geometry.getAttribute('_id') as BufferAttribute | undefined;
    const covered = (i: number) => hidden.some((set) => has(set, given(ids).getX(i)));
    const { zona } = mesh.material.userData as { zona?: string };
    const limb = mesh.name.startsWith('corpo');
    const at = mesh.geometry.getAttribute('position');
    const more = { ...(zona && { zone: zona }), sink: skinSink };
    if (limb) {
      add(mesh, (local) => local, ids ? every(covered) : null, more);
      continue;
    }
    // O reflexo e a sobrancelha do modelo dão lugar aos desenhados.
    if (mesh.name === 'brilho') {
      paintOver(mesh, GLINT, 4);
      continue;
    }
    if (mesh.name === 'sobrancelha') {
      paintOver(mesh, browPaint(face.brows), 3);
      continue;
    }
    if (mesh.name === 'iris' && eye.glow) mesh.material.name = 'luz';
    else if (mesh.name === 'iris') mesh.material.name = 'olho';
    if (mesh.name === 'iris' && eye.odd)
      for (const side of [1, -1])
        add(
          mesh,
          (local) => local,
          every((i) => at.getX(i) * side < 0),
          { ...more, zone: side > 0 ? 'olhos' : 'olhos2' },
          mould(mesh),
        );
    else add(mesh, (local) => local, null, more, mould(mesh));
    if (mesh.name === 'iris' && eye.pupil) paintOver(mesh, pupilPaint(eye.pupil), 1.5);
    if (mesh.name.startsWith('rosto'))
      for (const paint of facePaints(dress.face.mark, face.mouth, dress.face.stubble))
        paintOver(mesh, paint, 0.5);
  }

  const armas: Partial<Record<string, Weapon>> = {};
  const hands: HandSheet[] = [];
  const edges: Edges = {};
  const wings: Wing[] = [];
  const paints: [string, string][] = Object.entries(dress.paints);
  paints.push(['sobrancelha', dress.paints.cabelo]);
  paints.push(['marca', dress.face.markColor]);
  paints.push(['olhos2', otherEye(dress.paints.olhos)]);
  worn.forEach(({ sheet, meshes, own, wears }, order) => {
    const tag = `${own.file}#${String(order)}`;
    for (const { n, p, at } of sheet.proprios ?? []) {
      const parent = index.get(`${tag}/${p}`) ?? find(p);
      const lead = given(owner[parent]);
      const spot = n.startsWith('mecha') ? fit(at) : at;
      // O osso da arma é um só por mão, e quem mira o conhece pelo nome.
      const name = n.startsWith('arma.') ? n : `${tag}/${n}`;
      index.set(name, bones.length);
      bones.push({ n: name, p: parent, at: warp.spot(spot, lead).toArray() as Three });
      owner.push(lead);
    }
    const joint = (name: string) => index.get(`${tag}/${name}`) ?? find(name);
    const locals = sheet.ossos.map(joint);
    for (const { ossos, ponta, pai, tipo } of sheet.correntes ?? []) {
      const lead = given(owner[joint(pai)]);
      springs.correntes.push({
        ossos: ossos.map(joint),
        ponta: warp.spot(tipo ? ponta : fit(ponta), lead).toArray() as Three,
        pai: joint(pai),
        ...(tipo && { tipo }),
      });
    }
    for (const { ossos, pai, ...cloth } of sheet.panos ?? []) {
      const skirt = cloth.tipo === 'saia';
      const knots = ossos.map(joint);
      springs.panos.push({
        ...cloth,
        ossos: knots,
        pai: joint(pai),
        ...(skirt && { raio: SKIRT_ROOM }),
      });
      if (skirt) for (const knot of knots) hung.add(knot);
    }
    const moved = (spot: Three, side = 'R') =>
      warp.spot(spot, find(`wrist.${side}`)).toArray() as Three;
    for (const [weapon, { frente, cima, pontas }] of Object.entries(sheet.armas ?? {}) as [
      string,
      Weapon,
    ][])
      armas[weapon] = { frente, cima, pontas: pontas.map((spot) => moved(spot, weapon.slice(-1))) };
    if (sheet.mao) hands.push(sheet.mao);
    if (sheet.mao?.lado === 'R') {
      const { fio, boca } = sheet.mao;
      if (fio) edges.blade = [moved(fio[0]), moved(fio[1])];
      if (boca) edges.muzzle = { from: moved(boca.de), to: moved(boca.ate) };
    }
    for (const { ossos, lado } of sheet.asas ?? [])
      wings.push({ bones: ossos.map((bone) => `${tag}/${bone}`), side: lado });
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
      const shut = caps.filter(({ fecha }) => fecha);
      const away = (i: number) =>
        shut.some((cap) => tucksAway(cap, [at.getX(i), at.getY(i), at.getZ(i)]));
      if (lock) mesh.material.map = strand;
      const hair = lock && zona === undefined;
      add(
        mesh,
        (local) => given(locals[local]),
        hair
          ? shut.length > 0
            ? every(away)
            : null
          : ['pes', 'baixo', 'cima'].includes(parte)
            ? every(inside)
            : null,
        {
          dyed: !lock,
          zone: hair ? 'cabelo' : `${tag}/${String(zona)}`,
          ...(zona2 && { zone2: `${tag}/${zona2}` }),
          ...(forro && { lining: `${tag}/${forro}` }),
          sink: new Vector2(sinks(parte), 1),
          skirt: locals.some((bone) => hung.has(bone)) && hangs(mesh.geometry, locals, hung),
        },
        caps.length > 0 && hair
          ? (spots) => {
              for (let i = 0; i < spots.length; i += 3) {
                const p = fit([given(spots[i]), given(spots[i + 1]), given(spots[i + 2])]);
                spots.set(p, i);
              }
            }
          : undefined,
      );
    }
  });
  if (skirts) thicken(springs.colisores, parts, bones);

  const head = find('head');
  const sheet: Sheet = {
    ossos: bones,
    armas,
    molas: springs,
    cabeca: warp.spot(base.cabeca, head).toArray() as Three,
    alto: warp.spot([0, base.alto, 0], head).y,
    olho: warp.spot([0, base.olho, 0], head).y,
  };
  const figure = assemble({
    sheet,
    library,
    parts,
    role: roleFor(hands),
    temper: SOFT,
    edges,
    wings,
    light,
    mood: { sorriso: MOUTH_SHAPES[face.mouth].smile, ...(eye.shut && { piscar: 0 }) },
  });
  for (const [zone, color] of paints) figure.tint(zone, color);
  return figure;
}

/** O outro olho de quem tem um de cada cor: quente se este é frio, e o contrário. */
function otherEye(color: string) {
  const { h } = new Color(color).getHSL({ h: 0, s: 0, l: 0 });
  return h > 0.2 && h < 0.85 ? '#e8a92c' : '#2f9fd8';
}

/** Se alguma parte desta malha anda com os nós de uma saia. */
function hangs(geometry: BufferGeometry, locals: readonly number[], hung: ReadonlySet<number>) {
  const [skin, share] = [geometry.getAttribute('skinIndex'), geometry.getAttribute('skinWeight')];
  for (let i = 0; i < skin.count; i += 1)
    for (let k = 0; k < 4; k += 1)
      if (share.getComponent(i, k) && hung.has(given(locals[skin.getComponent(i, k)]))) return true;
  return false;
}

/** A grossura das pernas com o que a pessoa vestiu, em cima e embaixo de cada volume: é dela que a saia desvia. */
function thicken(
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
