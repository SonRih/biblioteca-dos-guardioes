/** Linhas por pedido (Fase 14.3C, ADR-077): nenhuma tela pede mais de 500 de uma vez. */
export const PAGE_ROWS = 500;

/**
 * Lê uma lista em páginas de até 500 linhas, em ordem estável, até acabar ou chegar a `max`. O
 * PostgREST corta respostas em 1.000 linhas (`max_rows`): pedir mais de uma vez perdia o resto.
 */
export async function fetchPages<T>(
  fetchPage: (from: number, to: number) => Promise<T[] | null>,
  max: number,
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; from < max; from += PAGE_ROWS) {
    const page = (await fetchPage(from, Math.min(from + PAGE_ROWS, max) - 1)) ?? [];
    all.push(...page);
    if (page.length < PAGE_ROWS) break;
  }
  return all;
}
