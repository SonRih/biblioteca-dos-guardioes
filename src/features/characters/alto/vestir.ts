import { BufferAttribute, BufferGeometry, Color, MeshStandardMaterial, Vector2 } from 'three';

import type { BoneData } from './corpo';
import { hangs, type Outer, sinkOf, skinSink, thicken, tucked } from './camadas';
import type { Weapon } from './clipes';
import { createWarp, shapeOf } from './corpos';
import { given } from './dado';
import type { Light } from './luz';
import {
  browPaint,
  facePaints,
  faceUv,
  GLINT,
  type Paint,
  paintTexture,
  pupilPaint,
} from './marcas';
import type { SpringSheet, Temper } from './molas';
import { assemble, type Edges, type Float, type Part, type Sheet, type Wing } from './montagem';
import { type HandSheet, roleFor } from './papeis';
import {
  type BodySheet,
  type Dress,
  openPiece,
  type PieceMesh,
  type PieceSheet,
  type PieceSource,
  type Three,
} from './pecas';
import { browHeight, EYE_SHAPES, type Face, MOUTH_SHAPES, shapeFace } from './rosto';
import { press, tucksAway } from './touca';

/**
 * Veste o corpo com peças soltas (ADR-122). Cada arquivo traz malha, pintura neutra, zonas de cor e a física dele; aqui
 * tudo vai para um esqueleto só, na proporção do corpo escolhido, e o que uma peça cobre some da que está embaixo.
 */

type Test = (i: number) => boolean;
type Skip = (a: number, b: number, c: number) => boolean;
/** Um triângulo só some quando os três pontos somem; no cabelo sob o capuz, basta um. */
const every =
  (test: Test): Skip =>
  (a, b, c) =>
    test(a) && test(b) && test(c);
const some =
  (test: Test): Skip =>
  (a, b, c) =>
    test(a) || test(b) || test(c);
const bits = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const has = (set: Uint8Array, i: number) => ((given(set[i >> 3]) >> (i & 7)) & 1) === 1;

const SOFT: Temper = { stiff: 0.12, heavy: 0.28, drag: 0.15, spread: 0.6 };
/** O desenho na pele fica um fio de cabelo acima dela. */
const LAYER = 0.0012;
/** A que distância da perna a saia fica. */
const SKIRT_ROOM = 0.018;
const HAND = /^(wrist|finger)/;

/** A cor de cada canal: do corpo e das zonas de cada peça, para pintar sem montar de novo. */
export function channelsOf(dress: Dress, zones: readonly PieceSheet['zonas'][]) {
  const { cabelo, olhos } = dress.paints;
  const paints: [string, string][] = [
    ...Object.entries(dress.paints),
    ['sobrancelha', cabelo],
    ['marca', dress.face.markColor],
    ['olhos2', otherEye(olhos)],
  ];
  dress.pieces.forEach(({ file, paints: own }, i) => {
    for (const [zone, { cor }] of Object.entries(zones[i] ?? {}))
      paints.push([`${file}#${String(i)}/${zone}`, own?.[zone] ?? cor]);
  });
  return paints;
}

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
  const faceless = pieces.some(({ sheet }) => sheet.cobre_rosto);
  const noHands = pieces.flatMap(({ sheet }) => sheet.cobre_mao ?? []);
  const outer: Outer = {
    shoe: worn.find(({ sheet, wears }) => sheet.cano !== undefined && wears('pes'))?.sheet,
    legs: worn.find(({ sheet, wears }) => sheet.barra !== undefined && wears('baixo'))?.sheet,
    top: worn.find(({ sheet, wears }) => sheet.aba !== undefined && wears('cima'))?.sheet,
    skirts: worn.some(
      ({ sheet, meshes, wears }) =>
        sheet.panos?.some(({ tipo }) => tipo === 'saia') &&
        meshes.some(({ material }) => wears((material.userData as { parte?: string }).parte ?? '')),
    ),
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
    mesh: PieceMesh,
    joint: (local: number) => number,
    skip: Skip | null,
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
  const mould = (mesh: PieceMesh, part = mesh.name) => {
    const shapes = Object.entries(mesh.morphs ?? {}).map(([name, i]) => ({
      name,
      at: given(mesh.geometry.morphAttributes.position?.[i]) as BufferAttribute,
    }));
    return (spots: Float32Array) => {
      shapeFace(spots, part, shapes, face);
    };
  };
  /** Uma camada de desenho por cima de uma malha do rosto. */
  const paintOver = (mesh: PieceMesh, paint: Paint, order: number) => {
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
      skin ? some(behind) : null,
      paint.tint ? { zone: paint.tint } : {},
      (spots) => {
        place(spots);
        for (let i = 0; i < at.count; i += 1)
          for (let k = 0; k < 3; k += 1)
            spots[i * 3 + k] = given(spots[i * 3 + k]) + no.getComponent(i, k) * LAYER;
      },
    );
  };

  const sink = new Vector2(0, skinSink(outer));
  for (const mesh of body.meshes) {
    const ids = mesh.geometry.getAttribute('_id') as BufferAttribute | undefined;
    const { zona } = mesh.material.userData as { zona?: string };
    const at = mesh.geometry.getAttribute('position');
    const more = { ...(zona && { zone: zona }), sink };
    if (mesh.name.startsWith('corpo')) {
      const skin = mesh.geometry.getAttribute('skinIndex');
      const gone = (i: number) => {
        if (hidden.some((set) => has(set, given(ids).getX(i)))) return true;
        const { n } = given(bones[skin.getX(i)]);
        return noHands.some((side) => HAND.test(n) && n.endsWith(side));
      };
      add(mesh, (local) => local, ids ? every(gone) : null, more);
      continue;
    }
    if (faceless) continue;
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
  const floats: Float[] = [];
  worn.forEach(({ sheet, meshes, own, wears }, order) => {
    const tag = `${own.file}#${String(order)}`;
    for (const { n, p, at, ritmo } of sheet.proprios ?? []) {
      const parent = index.get(`${tag}/${p}`) ?? find(p);
      const lead = given(owner[parent]);
      const spot = n.startsWith('mecha') ? fit(at) : at;
      // O osso da arma é um só por mão, e quem mira o conhece pelo nome.
      const name = n.startsWith('arma.') ? n : `${tag}/${n}`;
      index.set(name, bones.length);
      if (ritmo) floats.push({ bone: name, rhythm: ritmo });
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
    if (wears('costas'))
      for (const { ossos, lado } of sheet.asas ?? [])
        wings.push({ bones: ossos.map((bone) => `${tag}/${bone}`), side: lado });
    const beard = own.file.startsWith('barba-');
    const shut = caps.filter(({ fecha }) => fecha);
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
      const inside = (i: number) => tucked(outer, parte, at.getY(i));
      const away = (i: number) =>
        shut.some((cap) => tucksAway(cap, [at.getX(i), at.getY(i), at.getZ(i)]));
      if (lock) mesh.material.map = strand;
      const hair = lock && zona === undefined;
      let skip: Skip | null = null;
      if (hair) skip = shut.length > 0 && !beard ? some(away) : null;
      else if (['pes', 'baixo', 'cima'].includes(parte)) skip = every(inside);
      add(
        mesh,
        (local) => given(locals[local]),
        skip,
        {
          dyed: !lock,
          zone: hair ? (beard ? 'barba' : 'cabelo') : `${tag}/${String(zona)}`,
          ...(zona2 && { zone2: `${tag}/${zona2}` }),
          ...(forro && { lining: `${tag}/${forro}` }),
          ...(parte === 'flutua' && { airy: true }),
          sink: new Vector2(sinkOf(outer, parte), 1),
          skirt: locals.some((bone) => hung.has(bone)) && hangs(mesh.geometry, locals, hung),
        },
        caps.length > 0 && hair && !beard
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
  if (outer.skirts) thicken(springs.colisores, parts, bones);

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
    floats,
    light,
    mood: { sorriso: MOUTH_SHAPES[face.mouth].smile, ...(eye.shut && { piscar: 0 }) },
  });
  const zones = pieces.map((piece) => piece.sheet.zonas);
  /** Pinta de novo a mesma montagem: só as cores mudam. */
  const paint = (next: Dress) => {
    for (const [zone, color] of channelsOf(next, zones)) figure.tint(zone, color);
  };
  paint(dress);
  return { ...figure, paint };
}

/** O outro olho de quem tem um de cada cor: quente se este é frio, e o contrário. */
function otherEye(color: string) {
  const { h } = new Color(color).getHSL({ h: 0, s: 0, l: 0 });
  return h > 0.2 && h < 0.85 ? '#e8a92c' : '#2f9fd8';
}
