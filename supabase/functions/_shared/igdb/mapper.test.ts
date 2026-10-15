import { describe, expect, it } from 'vitest';

import { igdbFixture } from '../../tests/fixtures/igdb.ts';
import { clampTitle, kindOf, releaseOf, toGame, trackingHintOf } from './mapper.ts';
import { igdbGamesSchema } from './schemas.ts';

function game(id: string) {
  const parsed = igdbGamesSchema.parse(igdbFixture(`game-${id}`))[0];
  if (!parsed) {
    throw new Error(`fixture game-${id} vazia`);
  }
  return parsed;
}

describe('kindOf', () => {
  it.each([
    [{ game_type: 0 }, 'MAIN'],
    [{}, 'MAIN'],
    [{ game_type: 8 }, 'REMAKE'],
    [{ game_type: 9 }, 'REMASTER'],
    [{ game_type: 1 }, 'DLC'],
    [{ game_type: 7 }, 'DLC'],
    [{ game_type: 2 }, 'EXPANSION'],
    [{ game_type: 4 }, 'EXPANSION'],
    [{ game_type: 3 }, 'BUNDLE'],
    [{ game_type: 10 }, 'EDITION'],
    [{ game_type: 11 }, 'PORT'],
    [{ game_type: 99 }, 'OTHER'],
    [{ game_type: 0, version_parent: { id: 1, name: 'X' } }, 'EDITION'],
    [{ game_type: 3, version_parent: { id: 1, name: 'X' } }, 'EDITION'],
    [{ game_type: 8, version_parent: { id: 1, name: 'X' } }, 'REMAKE'],
  ] as const)('%o → %s', (input, expected) => {
    expect(kindOf(input)).toBe(expected);
  });
});

describe('releaseOf: data com a precisão da fonte', () => {
  const at = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 1000;

  it('dia exato quando a data coincide com um lançamento de formato dia', () => {
    expect(
      releaseOf({
        first_release_date: at('2023-03-24'),
        release_dates: [{ date: at('2023-03-24'), date_format: 0 }],
      }),
    ).toEqual({ date: '2023-03-24', precision: 'DAY' });
  });

  it('mês e ano normalizados como o banco exige', () => {
    expect(
      releaseOf({
        first_release_date: at('2016-03-15'),
        release_dates: [{ date: at('2016-03-15'), date_format: 1 }],
      }),
    ).toEqual({ date: '2016-03-01', precision: 'MONTH' });
    expect(
      releaseOf({
        first_release_date: at('2017-12-31'),
        release_dates: [{ date: at('2017-12-31'), date_format: 2 }],
      }),
    ).toEqual({ date: '2017-01-01', precision: 'YEAR' });
  });

  it('trimestre vira ano; sem registro correspondente, só o ano', () => {
    expect(
      releaseOf({
        first_release_date: at('2026-07-01'),
        release_dates: [{ date: at('2026-07-01'), date_format: 5 }],
      }),
    ).toEqual({ date: '2026-01-01', precision: 'YEAR' });
    expect(releaseOf({ first_release_date: at('2015-11-30') })).toEqual({
      date: '2015-01-01',
      precision: 'YEAR',
    });
  });

  it('sem data, "a definir" ou fora da faixa: desconhecida', () => {
    expect(releaseOf({})).toEqual({ date: null, precision: 'UNKNOWN' });
    expect(
      releaseOf({
        first_release_date: at('2027-01-01'),
        release_dates: [{ date: at('2027-01-01'), date_format: 7 }],
      }),
    ).toEqual({ date: null, precision: 'UNKNOWN' });
    expect(releaseOf({ first_release_date: at('1900-01-01') })).toEqual({
      date: null,
      precision: 'UNKNOWN',
    });
  });
});

describe('trackingHintOf', () => {
  it('só sugere contínuo quando é claramente online', () => {
    expect(trackingHintOf([2])).toBe('OPEN_ENDED');
    expect(trackingHintOf([1, 2, 5])).toBe('OPEN_ENDED');
    expect(trackingHintOf([2, 6])).toBe('OPEN_ENDED');
    expect(trackingHintOf([1, 2, 3])).toBeNull();
    expect(trackingHintOf([1])).toBeNull();
    expect(trackingHintOf(undefined)).toBeNull();
  });
});

describe('toGame (respostas reais)', () => {
  it('RE4 remake: capa grande, banner da arte, remake do original, data exata', () => {
    const mapped = toGame(game('132181'));
    expect(mapped).toMatchObject({
      externalId: '132181',
      title: 'Resident Evil 4',
      kind: 'REMAKE',
      firstRelease: { date: '2023-03-24', precision: 'DAY' },
      coverUrl: expect.stringMatching(
        /^https:\/\/images\.igdb\.com\/igdb\/image\/upload\/t_cover_big_2x\/[a-z0-9]+\.jpg$/,
      ) as unknown,
      bannerUrl: expect.stringMatching(/\/t_1080p\/[a-z0-9]+\.jpg$/) as unknown,
      parent: { externalId: '974', title: 'Resident Evil 4' },
    });
    expect(mapped.relations).toContainEqual({
      relation: 'REMAKE_OF',
      direction: 'to',
      externalId: '974',
    });
    expect(mapped.genreExternalIds).toEqual([5, 9, 31]);
  });

  it('RE4 original lista o remake como relação de volta', () => {
    expect(toGame(game('974')).relations).toContainEqual({
      relation: 'REMAKE_OF',
      direction: 'from',
      externalId: '132181',
    });
  });

  it('banner cai para captura de tela quando não há arte', () => {
    const base = game('8187');
    const mapped = toGame({ ...base, artworks: undefined, screenshots: [{ image_id: 'sc123' }] });
    expect(mapped.bannerUrl).toBe('https://images.igdb.com/igdb/image/upload/t_1080p/sc123.jpg');
    expect(toGame({ ...base, artworks: undefined, screenshots: undefined }).bannerUrl).toBeNull();
  });
});

describe('igdbGamesSchema', () => {
  it('rejeita estrutura inesperada', () => {
    expect(igdbGamesSchema.safeParse({ id: 1 }).success).toBe(false);
    expect(igdbGamesSchema.safeParse([{ name: 'Sem id' }]).success).toBe(false);
    expect(igdbGamesSchema.safeParse([{ id: 1, name: '' }]).success).toBe(false);
    expect(igdbGamesSchema.safeParse([{ id: 1, name: 'X', platforms: 'pc' }]).success).toBe(false);
  });

  it('descarta enfeites inválidos sem derrubar o jogo (imagem e link)', () => {
    const parsed = igdbGamesSchema.parse([
      {
        id: 1,
        name: 'X',
        cover: { image_id: '../../evil' },
        url: 'javascript:alert(1)',
        extra: 'ignorado',
      },
    ]);
    expect(parsed[0]).toEqual({ id: 1, name: 'X' });
  });
});

describe('clampTitle', () => {
  it('corta títulos acima de 300 caracteres sem quebrar palavra', () => {
    const long = `${'palavra '.repeat(60)}fim`;
    const clamped = clampTitle(long);
    expect(clamped.length).toBeLessThanOrEqual(300);
    expect(clamped.endsWith('palavra')).toBe(true);
  });
});
