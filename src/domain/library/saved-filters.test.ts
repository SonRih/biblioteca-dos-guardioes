import { describe, expect, it } from 'vitest';

import { filterQuery, MAX_SAVED_FILTERS, parseSavedFilters, withFilter } from './saved-filters';

describe('filtros salvos', () => {
  it('ignora a ordem dos parâmetros, o modo de ver e valores vazios', () => {
    expect(filterQuery(new URLSearchParams('ver=lista&status=BACKLOG&genero=rpg&q='))).toBe(
      filterQuery(new URLSearchParams('genero=rpg&status=BACKLOG')),
    );
  });

  it('descarta o que não tem a forma certa', () => {
    expect(parseSavedFilters('não é json')).toEqual([]);
    expect(parseSavedFilters('{"a":1}')).toEqual([]);
    expect(
      parseSavedFilters('[null, {"name":1,"query":"a=1"}, {"name":"RPG","query":"genero=rpg"}]'),
    ).toEqual([{ name: 'RPG', query: 'genero=rpg' }]);
  });

  it('mesmo nome substitui e a lista tem limite', () => {
    const list = withFilter([{ name: 'A', query: 'q=1' }], { name: 'A', query: 'q=2' });
    expect(list).toEqual([{ name: 'A', query: 'q=2' }]);
    const many = Array.from({ length: 20 }, (_, i) => ({ name: String(i), query: 'q=1' }));
    expect(many.reduce(withFilter, [])).toHaveLength(MAX_SAVED_FILTERS);
  });
});
