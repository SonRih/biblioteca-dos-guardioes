/** Filtros salvos da Biblioteca: um nome e os parâmetros da URL (sem o modo de ver). */
export interface SavedFilter {
  name: string;
  query: string;
}

export const MAX_SAVED_FILTERS = 12;
export const SAVED_FILTER_NAME_MAX = 40;

/** Forma única dos parâmetros: a mesma escolha feita em outra ordem é o mesmo filtro. */
export function filterQuery(params: URLSearchParams): string {
  const kept = [...params.entries()].filter(([key, value]) => key !== 'ver' && value !== '');
  kept.sort(([a], [b]) => (a < b ? -1 : 1));
  return new URLSearchParams(kept).toString();
}

/** O que foi guardado no aparelho pode ter sido mexido: só entra o que tem a forma certa. */
export function parseSavedFilters(raw: string | null): SavedFilter[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value
      .flatMap((item: unknown) => {
        const { name, query } = (item ?? {}) as Record<string, unknown>;
        return typeof name === 'string' && typeof query === 'string' && name && query
          ? [
              {
                name: name.slice(0, SAVED_FILTER_NAME_MAX),
                query: filterQuery(new URLSearchParams(query)),
              },
            ]
          : [];
      })
      .slice(0, MAX_SAVED_FILTERS);
  } catch {
    return [];
  }
}

/** Mesmo nome substitui; o mais novo fica no fim. */
export function withFilter(list: SavedFilter[], filter: SavedFilter): SavedFilter[] {
  return [...list.filter((item) => item.name !== filter.name), filter].slice(-MAX_SAVED_FILTERS);
}
