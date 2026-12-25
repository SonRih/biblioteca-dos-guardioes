import { partnershipLevel } from '../../domain/companions/partnership';

/** O que a sala ganha no próximo nível (motivo para zerar mais um juntos). */
const NEXT_UNLOCK: Record<string, string> = {
  Conhecido: 'a sala com almofadas e abajur',
  Companheiro: 'o sofá, a pipoca e as luzinhas',
  'Parceiro de batalha': 'os troféus, as espadas e o brasão',
  'Aliado lendário': 'o fliperama e as luzes coloridas',
  'Irmão de jornada': 'a janela da aurora e os troféus de ouro',
};

export function friendshipUnlock(games: number): string | null {
  const next = partnershipLevel(games).next;
  return next ? (NEXT_UNLOCK[next.label] ?? null) : null;
}
