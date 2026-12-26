import { partnershipRank } from './partnership';

/**
 * A vitrine do herói no Salão (ADR-099): título, sala e pose. O servidor calcula o que já foi
 * conquistado e confere cada escolha; aqui ficam os nomes e as frases.
 */
export type HeroPose = 'vitoria';

/** O nível de parceria que libera a pose de vitória (8 jogos juntos). */
export const POSE_RANK = 3;

const TITLES: Record<string, { name: string; how: string; unit: string }> = {
  PRIMEIRA_FASE: { name: 'Primeira fase', how: 'Zerar um jogo juntos', unit: 'jogo' },
  REVANCHE: { name: 'Revanche', how: 'Zerar de novo o mesmo jogo, juntos', unit: 'jogo' },
  NOTA_DEZ: { name: 'Gosto afinado', how: 'Três jogos juntos com nota 9 ou mais', unit: 'jogos' },
  ANO_DE_OURO: { name: 'Ano de ouro', how: 'Cinco jogos juntos no mesmo ano', unit: 'jogos' },
  VELHA_GUARDA: {
    name: 'Velha guarda',
    how: 'Três anos entre o primeiro e o último jogo juntos',
    unit: 'anos',
  },
  MARATONA: { name: 'Maratonistas', how: 'Cem horas em jogos zerados juntos', unit: 'horas' },
  GUILDA: { name: 'Companheiros de guilda', how: 'Três RPGs juntos', unit: 'jogos' },
  ESQUADRAO: { name: 'Esquadrão', how: 'Três jogos de tiro juntos', unit: 'jogos' },
  RINGUE: {
    name: 'Dupla de ringue',
    how: 'Três jogos de luta ou pancadaria juntos',
    unit: 'jogos',
  },
  DUAS_CABECAS: { name: 'Duas cabeças', how: 'Três quebra-cabeças juntos', unit: 'jogos' },
};

export interface HeroTitle {
  key: string;
  name: string;
  how: string;
  unit: string;
  value: number;
  target: number;
  done: boolean;
}

/** Título que esta versão do app ainda não conhece não aparece. */
export const titleName = (key: string | null): string | null => TITLES[key ?? '']?.name ?? null;

export function heroTitles(
  rows: readonly { key: string; value: number; target: number; done: boolean }[],
): HeroTitle[] {
  return rows.flatMap((row) => {
    const text = TITLES[row.key];
    return text ? [{ ...row, ...text }] : [];
  });
}

/** A sala que aparece: a escolhida ou a do nível; nunca acima do que a dupla já alcançou. */
export function heroRoom(hero: { gamesCount: number; roomLevel: number | null }): number {
  const rank = partnershipRank(hero.gamesCount);
  return hero.roomLevel === null ? rank : Math.min(hero.roomLevel, Math.max(1, rank));
}
