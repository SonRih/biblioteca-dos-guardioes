/** Lote de busca ou de aceite no IGDB (12.1, ADR-065). */
export type LinkRunKind = 'search' | 'accept';

/** Quanto esperar quando a cota de buscas do IGDB acaba (100 lotes a cada 10 min no servidor). */
export const LIMIT_WAIT_SECONDS = 60;

const count = (value: number) => new Intl.NumberFormat('pt-BR').format(value);

/** "312 de 1.474 procurados · continua em 1 min · você pode sair desta tela" (14.3C). */
export function limitMessage(
  kind: LinkRunKind,
  done: number,
  total: number,
  seconds: number,
): string {
  const wait = seconds >= 60 ? `${String(Math.round(seconds / 60))} min` : `${String(seconds)} s`;
  const what = kind === 'search' ? 'procurados' : 'aceitos';
  return `${count(done)} de ${count(total)} ${what} · continua em ${wait} · você pode sair desta tela (o que já foi ligado fica salvo)`;
}
