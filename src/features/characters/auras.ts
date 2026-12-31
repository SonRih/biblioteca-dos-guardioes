import type { AURAS, Value } from '../../domain/characters/catalog';
import { closedSkin, type CharacterLook } from '../../domain/characters/look';
import { lookColor, skinPiece, type SkinPiece } from '../../domain/wardrobe/wardrobe';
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
};

/** As épicas, as lendárias e as de festa têm efeito próprio, com o nome da skin. */
export const OWN = [
  ...(['cristal', 'ciborgue', 'vampiro', 'relojoeira', 'rastreadora', 'navegador'] as const),
  ...(['tambor', 'ronin', 'cartografo', 'aurora', 'fantasma', 'relampago', 'veu'] as const),
  'selvagem',
  ...(['dragao', 'solar', 'tempo', 'crepusculo', 'valquiria', 'cometa', 'jarl'] as const),
  ...(['corsario', 'monge', 'estelar', 'tempestade', 'trovao', 'ceifador'] as const),
  ...(['alvorada', 'vazio', 'presas'] as const),
  ...(['cabra', 'natal', 'frevo', 'toca', 'arraial', 'ventos', 'papelao', 'lanterna'] as const),
] as const satisfies readonly (SkinPiece & StyleName)[];
/** A incomum não acende nada. */
const PLAIN: SkinPiece = 'arcade';

/**
 * O que acompanha esta aparência (ADR-124): o efeito escolhido ou o da skin vestida por inteiro. A rara leva só a luz da cor dela;
 * épica, lendária e skin de festa têm efeito próprio.
 */
export function auraOf(look: CharacterLook): { name: StyleName | null; color: string } | null {
  if (look.aura) return { name: look.aura, color: COLORS[look.aura] };
  const piece = look.hat === look.outfit || closedSkin(look) ? skinPiece(look.outfit) : null;
  if (!piece || piece === PLAIN) return null;
  return { name: OWN.find((name) => name === piece) ?? null, color: lookColor(look) };
}
