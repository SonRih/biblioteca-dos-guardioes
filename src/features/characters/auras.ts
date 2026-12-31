import type { AURAS, Value } from '../../domain/characters/catalog';
import { closedSkin, type CharacterLook } from '../../domain/characters/look';
import { lookColor, skinPiece, type Rarity, type SkinPiece } from '../../domain/wardrobe/wardrobe';
import type { Grade } from './aura/chegada';
import type { StyleName } from './aura/estilos';

/** A cor de cada efeito livre, para a luz que aparece antes dele. */
const COLORS: Record<Value<typeof AURAS>, string> = {
  neve: '#8fd8ff',
  vento: '#6fe6c2',
  petalas: '#ff9ec4',
  ondas: '#27a6ea',
  engrenagens: '#d08a3a',
  nevoa: '#7a3cff',
  chamas: '#ff5510',
  raios: '#3f8cff',
  dourada: '#ffae1e',
  avioes: '#8fd3ff',
  vagalumes: '#a8e03a',
  pixels: '#35d8ff',
  dados: '#8a3cf0',
  cartas: '#c8385a',
  almas: '#2fe0c0',
  runas: '#7a3cff',
  cristais: '#7ad0ff',
  boreal: '#22e6a0',
  constelacao: '#6a8cff',
  laminas: '#5a8cff',
  eclipse: '#ff7a2a',
  galaxia: '#8a5cff',
  fogos: '#ffd35a',
};

/** As épicas têm efeito próprio, com o nome da skin. */
const EPIC = [
  ...(['cristal', 'ciborgue', 'vampiro', 'relojoeira', 'rastreadora', 'navegador'] as const),
  ...(['tambor', 'ronin', 'cartografo', 'aurora', 'fantasma', 'relampago', 'veu'] as const),
  'selvagem',
] as const satisfies readonly (SkinPiece & StyleName)[];
/** As lendárias e as de festa têm o efeito inteiro. */
const GRAND = [
  ...(['dragao', 'solar', 'tempo', 'crepusculo', 'valquiria', 'cometa', 'jarl'] as const),
  ...(['corsario', 'monge', 'estelar', 'tempestade', 'trovao', 'ceifador'] as const),
  ...(['alvorada', 'vazio', 'presas', 'estandarte'] as const),
  ...(['cabra', 'natal', 'frevo', 'toca', 'arraial', 'ventos', 'papelao', 'lanterna'] as const),
  'virada',
] as const satisfies readonly (SkinPiece & StyleName)[];
export const OWN = [...EPIC, ...GRAND] as const;
/** A incomum não acende nada. */
const PLAIN: SkinPiece = 'arcade';

/** A skin vestida por inteiro; nula em quem montou o próprio visual. */
const wholeSkin = (look: CharacterLook): SkinPiece | null =>
  look.hat === look.outfit || closedSkin(look) ? skinPiece(look.outfit) : null;

/**
 * O que acompanha esta aparência (ADR-124): o efeito escolhido ou o da skin vestida por inteiro. A rara leva só a luz da cor dela;
 * épica, lendária e skin de festa têm efeito próprio.
 */
export function auraOf(look: CharacterLook): { name: StyleName | null; color: string } | null {
  if (look.aura) return { name: look.aura, color: COLORS[look.aura] };
  const piece = wholeSkin(look);
  if (!piece || piece === PLAIN) return null;
  return { name: OWN.find((name) => name === piece) ?? null, color: lookColor(look) };
}

/** Como esta aparência chega: cada raridade tem a sua entrada. */
export function gradeOf(look: CharacterLook): Grade {
  const piece = wholeSkin(look);
  if (GRAND.some((name) => name === piece)) return 'lendaria';
  return EPIC.some((name) => name === piece) ? 'epica' : 'rara';
}

/** A entrada de uma recompensa que acabou de chegar, pela raridade dela. */
const GRADES: Record<Rarity, Grade> = {
  UNCOMMON: 'rara',
  RARE: 'rara',
  EPIC: 'epica',
  SPECIAL: 'epica',
  LEGENDARY: 'lendaria',
  UNIQUE: 'lendaria',
};
export const gradeFor = (rarity: Rarity | null): Grade => (rarity ? GRADES[rarity] : 'epica');

const GOLD = '#f0a63a';
/** A luz do pedestal: a cor de quem está em cima, sempre viva, mesmo quando a roupa é escura. */
export function glowOf(look: CharacterLook): string {
  const color = auraOf(look)?.color;
  if (!color) return GOLD;
  const parts = [1, 3, 5].map((from) => parseInt(color.slice(from, from + 2), 16));
  const lift = 235 / Math.max(...parts, 1);
  return `rgb(${parts.map((part) => String(Math.round(part * lift))).join(' ')})`;
}
