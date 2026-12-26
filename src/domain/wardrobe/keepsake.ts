import type { Keepsake } from './wardrobe';

const count = (value: number, one: string, many: string) =>
  `${value.toLocaleString('pt-BR')} ${value === 1 ? one : many}`;

/** O texto do cartão: o que a biblioteca da pessoa guardava no dia em que ela abriu o presente. */
export function keepsakeLines({
  on,
  games,
  completed,
  first,
  last,
  companion,
}: Keepsake): string[] {
  const lines: string[] = [];
  if (games === 0) {
    lines.push('A sua biblioteca ainda está em branco. Toda coleção começa assim.');
  } else {
    lines.push(`A sua biblioteca guarda ${count(games, 'jogo', 'jogos')}.`);
  }
  if (completed > 0) {
    lines.push(
      games === 1
        ? 'Você já viu os créditos dele.'
        : `Você viu os créditos de ${completed.toLocaleString('pt-BR')} deles.`,
    );
  }
  if (first && last && first.title !== last.title) {
    lines.push(
      `O zerado mais antigo é ${first.title}, de ${String(first.year)}. O mais recente é ${last.title}.`,
    );
  }
  if (companion) {
    lines.push(
      `${companion.name} esteve do seu lado em ${count(companion.games, 'final', 'finais')}.`,
    );
  }
  // Aberto em dezembro, o voto é para o ano que vem; em janeiro, para o que acabou de começar.
  const month = on.slice(5, 7);
  const year = Number(on.slice(0, 4)) + (month === '12' ? 1 : 0);
  const wish = month === '12' || month === '01' ? `Que ${String(year)} traga` : 'Que nunca faltem';
  lines.push(`${wish} boas histórias, e tempo para jogar todas.`);
  return lines;
}
