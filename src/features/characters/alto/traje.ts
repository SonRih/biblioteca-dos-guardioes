import { KITS, type ClosedSkin } from '../../../domain/characters/catalog';
import {
  closedSkin,
  fullLegend,
  PAINT_SLOTS,
  petOf,
  showpiece,
  type CharacterLook,
  type PetLook,
  type PieceSlot,
} from '../../../domain/characters/look';
import { petKind, type Gear } from '../../../domain/characters/pets';
import { cloudColor } from '../cloud';
import creatures from './criaturas/pecas.json';
import type { Dress, Worn } from './pecas';
import index from './pecas/pecas.json';
import { MOUTH_SHAPES } from './rosto';

/** Da aparência escolhida para as peças que vestem o corpo (ADR-122). */

/** O que se sabe de uma peça sem abrir o arquivo dela (`pecas.json`, escrito por `aperta.mjs`). */
interface PieceInfo {
  /** Só nas roupas: cima, baixo, pes, maos, costas, flutua e os acréscimos dos estágios. */
  partes?: readonly string[];
  /** Cada cor: o nome, a de partida e, nas roupas, em que partes ela aparece. */
  zonas?: Readonly<Record<string, readonly string[]>>;
  /** Como fica na cabeça: por cima do cabelo todo, só em volta, ou fechada em cima dele. */
  touca?: string;
  /** Falso quando é uma cabeça inteira: rosto e cabelo de quem veste somem. */
  rosto?: boolean;
}
const PIECES = index as Readonly<Partial<Record<string, PieceInfo>>>;
export const pieceInfo = (file: string): PieceInfo => PIECES[file] ?? {};

const HANDS = { left: 'mao-', right: 'mao-' } as const;
const FILES = {
  outfit: 'roupa-',
  legs: 'roupa-',
  feet: 'roupa-',
  gloves: 'roupa-',
  hat: 'chapeu-',
  glasses: 'oculos-',
  mask: 'mascara-',
  ear: 'brinco-',
  neck: 'colar-',
  wrist: 'pulso-',
  back: 'costas-',
  ...HANDS,
} as const satisfies Record<PieceSlot, string>;
/** A parte da roupa que cada escolha avulsa troca. */
export const OUTFIT_PARTS = { legs: 'baixo', feet: 'pes', gloves: 'maos' } as const;
type OutfitSlot = keyof typeof OUTFIT_PARTS;
const isOutfitSlot = (slot: PieceSlot): slot is OutfitSlot => slot in OUTFIT_PARTS;

/** O que está em cada mão: o que a pessoa escolheu ou o que já vem com a roupa. */
export const heldIn = (look: CharacterLook, side: 'left' | 'right') =>
  look[side] === 'traje' ? (KITS[look.outfit]?.[side] ?? null) : look[side];

/** O arquivo da peça que ocupa este lugar; nulo quando não há nada. */
export function fileOf(look: CharacterLook, slot: PieceSlot): string | null {
  const value = slot === 'left' || slot === 'right' ? heldIn(look, slot) : look[slot];
  if (value === null || value === 'nada') return null;
  const file = `${FILES[slot]}${value}`;
  // Algumas skins têm um item diferente em cada mão.
  return slot === 'right' && `${file}-esq` in PIECES ? `${file}-esq` : file;
}

/** As partes da roupa que aparecem com o que a pessoa vestiu. */
function outfitParts(look: CharacterLook): string[] {
  const stage = fullLegend(look) && look.stage;
  const wears: Partial<Record<string, boolean>> = {
    baixo: look.legs === null,
    pes: look.feet === null,
    maos: look.gloves === null,
    costas: look.back === null,
    flutua: showpiece(look) !== null,
    dois: Boolean(stage),
    tres: stage === 'tres',
  };
  return (pieceInfo(`roupa-${look.outfit}`).partes ?? []).filter((part) => wears[part] ?? true);
}

/** As cores que a pessoa trocou numa parte: zona e cor. */
const paintsOf = (look: CharacterLook, slot: PieceSlot) => {
  const tag = `${PAINT_SLOTS[slot]}.`;
  return Object.fromEntries(
    Object.entries(look.paints).flatMap(([key, color]) =>
      key.startsWith(tag) && color ? [[key.slice(tag.length), color]] : [],
    ),
  );
};

export interface PaintZone {
  zone: string;
  label: string;
  /** A cor de agora e a de partida. */
  color: string;
  own: string;
}
/** As cores que dá para trocar numa parte, na ordem da peça. */
export function zonesOf(look: CharacterLook, slot: PieceSlot): PaintZone[] {
  const file = fileOf(look, slot);
  if (!file) return [];
  const parts = isOutfitSlot(slot) ? [OUTFIT_PARTS[slot]] : outfitParts(look);
  const mine = paintsOf(look, slot);
  return Object.entries(pieceInfo(file).zonas ?? {}).flatMap(([zone, [label, color, where]]) => {
    if (!label || !color) return [];
    if (where !== undefined && !where.split(' ').some((part) => parts.includes(part))) return [];
    const own = file === 'brinco-elfo' ? look.skin : color;
    return [{ zone, label, own, color: mine[zone] ?? own }];
  });
}

const CREATURES = creatures as Readonly<Partial<Record<string, PieceInfo>>>;
/** O que o mascote está vestindo: a armadura de quem carrega gente vem com a sela. */
export const wornGear = ({ name, gear }: Pick<PetLook, 'name' | 'gear'>): readonly Gear[] =>
  gear === 'armadura' && petKind(name).mount ? ['sela', 'armadura'] : gear ? [gear] : [];
/** As cores que dá para trocar no mascote (ADR-123): as dele, e as do traje que ele veste. */
export function petZones(look: CharacterLook): PaintZone[] {
  const pet = petOf(look);
  if (!pet) return [];
  const worn = wornGear(pet);
  return Object.entries(CREATURES[pet.name]?.zonas ?? {}).flatMap(([zone, [label, own, where]]) => {
    if (!label || !own) return [];
    // As maiúsculas são do traje.
    const ofGear = zone !== zone.toLowerCase();
    if (ofGear && !where?.split(' ').some((gear) => (worn as readonly string[]).includes(gear)))
      return [];
    return [{ zone, label, own, color: pet.colors[zone] ?? own }];
  });
}

/** Personagem pronto, ou as peças no corpo escolhido. */
export type Outfitting = { closed: ClosedSkin } | { closed: null; dress: Dress };

export function dressOf(look: CharacterLook): Outfitting {
  const closed = closedSkin(look);
  if (closed) return { closed };
  const hat = look.hat ? pieceInfo(`chapeu-${look.hat}`) : null;
  const faceless = hat?.rosto === false;
  const covered = hat?.touca === 'chapeu' || hat?.touca === 'fecha';
  const pieces: Worn[] = [];
  const put = (slot: PieceSlot, parts?: readonly string[], base: Record<string, string> = {}) => {
    const file = fileOf(look, slot);
    if (file)
      pieces.push({
        file,
        ...(parts && { parts }),
        paints: { ...base, ...paintsOf(look, slot) },
      });
  };
  const cloud = look.outfit === 'tempestade' ? cloudColor() : null;
  put('outfit', outfitParts(look), cloud ? { w: cloud } : {});
  for (const slot of ['legs', 'feet', 'gloves'] as const) put(slot, [OUTFIT_PARTS[slot]]);
  for (const slot of ['back', 'neck', 'wrist', 'hat', 'left', 'right'] as const) put(slot);
  if (!faceless) {
    if (look.hair) pieces.push({ file: `cabelo-${look.hair}` });
    if (look.beard && look.beard !== 'rala' && !look.mask)
      pieces.push({ file: `barba-${look.beard}` });
    // Óculos de aviação ficam na testa: não cabem debaixo de um chapéu.
    if (look.glasses !== 'aventureiro' || !covered) put('glasses');
    put('mask');
    put('ear', undefined, look.ear === 'elfo' ? { a: look.skin } : {});
    const { extra } = MOUTH_SHAPES[look.mouth];
    if (extra && !look.mask) pieces.push({ file: `boca-${extra}` });
  }
  return {
    closed: null,
    dress: {
      body: look.body,
      pieces,
      paints: {
        pele: look.skin,
        olhos: look.eyeColor,
        cabelo: look.hairColor,
        barba: look.beardColor ?? look.hairColor,
      },
      face: {
        eyes: look.eyes,
        brows: look.brows,
        mouth: look.mouth,
        mark: look.mark,
        markColor: look.markColor,
        stubble: look.beard === 'rala',
      },
    },
  };
}
