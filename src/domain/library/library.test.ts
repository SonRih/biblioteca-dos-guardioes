import { describe, expect, it } from 'vitest';

import { formatDuration } from '../../shared/format';
import {
  countByPlatform,
  countByStatus,
  findOwnedByTitle,
  filterAndSort,
  nextSecondarySlot,
  ownedPlatformNames,
  ownershipNotice,
  parseLibraryFilters,
  type LibraryItem,
} from './library';

function item(overrides: Partial<LibraryItem>): LibraryItem {
  return {
    userGameId: 'ug',
    gameId: 'g',
    title: 'Jogo',
    coverUrl: null,
    bannerUrl: null,
    firstRelease: { date: null, precision: 'UNKNOWN' },
    isManual: false,
    status: 'BACKLOG',
    holdReason: null,
    statusNote: null,
    statusChangedAt: '2026-10-01T00:00:00Z',
    trackingMode: 'STORY',
    featuredSlot: null,
    favorite: false,
    rating: null,
    completionRatingAvg: null,
    completionRatingCount: 0,
    progressPercent: null,
    visibility: 'PRIVATE',
    platformIds: [],
    genreIds: [],
    completionCount: 0,
    playtimeSeconds: 0,
    lastSessionOn: null,
    lastActivityAt: '2026-10-01T00:00:00Z',
    createdAt: '2026-10-01T00:00:00Z',
    ...overrides,
  };
}

const ITEMS = [
  item({
    userGameId: '1',
    title: 'Just Cause 3',
    status: 'COMPLETED',
    platformIds: ['steam', 'epic'],
    playtimeSeconds: 108000,
    rating: 8,
    createdAt: '2026-10-03T00:00:00Z',
  }),
  item({
    userGameId: '2',
    title: 'Borderlands 2',
    status: 'ON_HOLD',
    holdReason: 'WAITING_GROUP',
    favorite: true,
    playtimeSeconds: 50000,
    createdAt: '2026-10-01T00:00:00Z',
    lastActivityAt: '2026-10-10T00:00:00Z',
  }),
  item({
    userGameId: '3',
    title: 'Counter-Strike 2',
    status: 'PLAYING',
    trackingMode: 'OPEN_ENDED',
    genreIds: ['shooter'],
    featuredSlot: 2,
    createdAt: '2026-10-02T00:00:00Z',
  }),
  item({ userGameId: '4', title: 'Ação Épica', status: 'BACKLOG', featuredSlot: 1 }),
];

describe('filtros da biblioteca', () => {
  it('lê os search params e cai no padrão com valores inválidos', () => {
    const filters = parseLibraryFilters(
      new URLSearchParams('status=XYZ&ordem=nada&ver=lista&q=  zelda '),
    );
    expect(filters).toEqual({ ordem: 'titulo', ver: 'lista', q: 'zelda' });
  });

  it('filtra por status, plataforma, gênero, modo, favorito e busca (sem acento)', () => {
    const ids = (params: string) =>
      filterAndSort(ITEMS, parseLibraryFilters(new URLSearchParams(params))).map(
        (x) => x.userGameId,
      );
    expect(ids('status=ON_HOLD')).toEqual(['2']);
    expect(ids('plataforma=epic')).toEqual(['1']);
    expect(ids('genero=shooter')).toEqual(['3']);
    expect(ids('modo=OPEN_ENDED')).toEqual(['3']);
    expect(ids('favoritos=1')).toEqual(['2']);
    expect(ids('q=acao')).toEqual(['4']);
  });

  it('ordena por título (padrão), adicionado, conclusão, atividade, tempo e nota', () => {
    const order = (sort: string) =>
      filterAndSort(ITEMS, parseLibraryFilters(new URLSearchParams(`ordem=${sort}`))).map(
        (x) => x.userGameId,
      );
    expect(order('adicionado')).toEqual(['1', '3', '4', '2']);
    expect(order('titulo')).toEqual(['4', '2', '3', '1']);
    expect(order('atividade')[0]).toBe('2');
    expect(order('tempo')).toEqual(['1', '2', '4', '3']);
    expect(order('nota')[0]).toBe('1');
    expect(
      filterAndSort(ITEMS, parseLibraryFilters(new URLSearchParams(''))).map((x) => x.userGameId),
    ).toEqual(['4', '2', '3', '1']);
    const dated = ITEMS.map((x) =>
      x.userGameId === '3'
        ? { ...x, lastCompletedOn: '2026-05-01' }
        : x.userGameId === '2'
          ? { ...x, lastCompletedOn: '2025-01-01' }
          : x,
    );
    expect(
      filterAndSort(dated, parseLibraryFilters(new URLSearchParams('ordem=conclusao'))).map(
        (x) => x.userGameId,
      ),
    ).toEqual(['3', '2', '4', '1']);
  });

  it('conta por status e acha a próxima posição secundária', () => {
    expect(countByStatus(ITEMS)).toEqual({
      BACKLOG: 1,
      PLAYING: 1,
      ON_HOLD: 1,
      DROPPED: 0,
      COMPLETED: 1,
    });
    expect(nextSecondarySlot(ITEMS)).toBe(3);
  });
});

describe('formatDuration', () => {
  it.each([
    [0, '—'],
    [45 * 60, '45 min'],
    [90 * 60, '1 h 30 min'],
    [2 * 3600, '2 h'],
    [108000, '30 h'],
  ])('%i s → %s', (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text);
  });
});

describe('"Tenho esse jogo?" e aviso de repetido (11C)', () => {
  const names = new Map([
    ['p-steam', 'Steam'],
    ['p-gog', 'GOG'],
  ]);
  const items = [
    item({ userGameId: 'a', title: 'Pokémon Ruby', platformIds: ['p-gog', 'p-steam'] }),
    item({ userGameId: 'b', title: 'Hades', platformIds: ['p-steam'] }),
    item({ userGameId: 'c', title: 'Celeste', platformIds: [] }),
  ];

  it('busca por título sem acento nem caixa, a partir de 2 letras', () => {
    expect(findOwnedByTitle(items, 'pokemon').map((i) => i.userGameId)).toEqual(['a']);
    expect(findOwnedByTitle(items, 'h')).toEqual([]);
    expect(findOwnedByTitle(items, 'zzz')).toEqual([]);
  });

  it('lista as lojas do jogo e conta jogos por loja', () => {
    expect(ownedPlatformNames({ platformIds: ['p-gog', 'p-steam'] }, names)).toEqual([
      'GOG',
      'Steam',
    ]);
    expect(countByPlatform(items).get('p-steam')).toBe(2);
    expect(countByPlatform(items).get('p-gog')).toBe(1);
  });

  it('monta o aviso de repetido', () => {
    expect(ownershipNotice(['GOG'])).toBe('Você já tem este jogo na GOG.');
    expect(ownershipNotice(['GOG', 'Steam'])).toBe('Você já tem este jogo na GOG e Steam.');
    expect(ownershipNotice([])).toBe('Você já tem este jogo na sua biblioteca.');
  });
});
