import { describe, expect, it, vi } from 'vitest';

import { CatalogRequestError } from '../catalog/search.ts';
import { SourceUnavailable, type MetadataCandidate } from '../catalog/types.ts';
import {
  BATCH_SIZE,
  handleLink,
  type LinkDeps,
  type QueueEntry,
  type RecordResult,
} from './link.ts';
import { pickSuggestion, suggestWithVariants } from './pick.ts';

function candidate(
  overrides: Partial<MetadataCandidate> & { externalId: string; title: string },
): MetadataCandidate {
  return {
    firstRelease: { date: null, precision: 'UNKNOWN' },
    coverUrl: null,
    kind: 'MAIN',
    editionTitle: null,
    parent: null,
    platformExternalIds: [],
    genreExternalIds: [],
    trackingHint: null,
    ...overrides,
  };
}

const year = (y: number) => ({ date: `${String(y)}-01-01`, precision: 'YEAR' as const });

describe('pickSuggestion', () => {
  it('prefere o mesmo título com o mesmo ano, no PC', () => {
    const picked = pickSuggestion('Resident Evil 4', 2005, [
      candidate({
        externalId: '1',
        title: 'Resident Evil 4',
        firstRelease: year(2023),
        kind: 'REMAKE',
      }),
      candidate({ externalId: '2', title: 'Resident Evil 4', firstRelease: year(2005) }),
    ]);
    expect(picked?.id).toBe('2');
    expect(picked?.year).toBe(2005);
  });

  it('não sugere DLC, edição nem título parecido demais', () => {
    expect(
      pickSuggestion('Hades', 2020, [
        candidate({ externalId: '1', title: 'Hades Soundtrack', kind: 'DLC' }),
        candidate({ externalId: '2', title: 'Hades Edition', kind: 'EDITION' }),
        candidate({ externalId: '3', title: 'Hades II Torre Nova Aventura Extra' }),
      ]),
    ).toBeNull();
  });

  it('título vazio ou sem candidatos: nada', () => {
    expect(pickSuggestion('   ', null, [candidate({ externalId: '1', title: 'X' })])).toBeNull();
    expect(pickSuggestion('Celeste', 2018, [])).toBeNull();
  });

  it('homônimos de anos diferentes sem ano: não adivinha (Tomb Raider 1996 × 2013)', () => {
    const candidates = [
      candidate({ externalId: '1', title: 'Tomb Raider', firstRelease: year(1996) }),
      candidate({ externalId: '2', title: 'Tomb Raider', firstRelease: year(2013) }),
    ];
    expect(pickSuggestion('Tomb Raider', null, candidates)).toBeNull();
    expect(pickSuggestion('Tomb Raider', 2013, candidates)?.id).toBe('2');
  });

  it('empate de título sem ano: prefere o lançamento do PC', () => {
    const picked = pickSuggestion('Dredge', null, [
      candidate({ externalId: '1', title: 'Dredge', platformExternalIds: [130] }),
      candidate({ externalId: '2', title: 'Dredge', platformExternalIds: [6] }),
    ]);
    expect(picked?.id).toBe('2');
  });
});

interface Fake {
  deps: LinkDeps;
  recorded: RecordResult[][];
  linked: { store: string; pairs: { gameId: string; externalId: string }[] }[];
  resolved: [string, string][];
  rejected: string[];
  ensured: string[];
}

function fake(options: {
  entries?: QueueEntry[];
  total?: number;
  bridge?: Record<string, string>;
  catalog?: Record<string, string | null>;
  search?: (title: string) => MetadataCandidate[];
  failSearchAt?: number;
  allow?: boolean;
  configured?: boolean;
  high?: { total: number; items: { entryId: string; igdbId: string }[] };
}): Fake {
  const state: Fake = {
    recorded: [],
    linked: [],
    resolved: [],
    rejected: [],
    ensured: [],
    deps: undefined as unknown as LinkDeps,
  };
  let searches = 0;
  state.deps = {
    configured: options.configured ?? true,
    allow: () => Promise.resolve(options.allow ?? true),
    queue: () =>
      Promise.resolve({
        entries: options.entries ?? [],
        total: options.total ?? options.entries?.length ?? 0,
      }),
    bridge: (_store, ids) =>
      Promise.resolve(
        new Map(
          ids.flatMap((id) => (options.bridge?.[id] ? [[id, options.bridge[id]] as const] : [])),
        ),
      ),
    ensureGame: (igdbId) => {
      state.ensured.push(igdbId);
      return Promise.resolve(
        options.catalog ? (options.catalog[igdbId] ?? null) : `game-${igdbId}`,
      );
    },
    linkRefs: (store, pairs) => {
      state.linked.push({ store, pairs });
      return Promise.resolve();
    },
    search: (title) => {
      searches += 1;
      if (options.failSearchAt !== undefined && searches >= options.failSearchAt) {
        return Promise.reject(new SourceUnavailable('unstable', 'upstream_503'));
      }
      return Promise.resolve(options.search ? options.search(title) : []);
    },
    record: (_account, results) => {
      state.recorded.push(results);
      return Promise.resolve();
    },
    highConfidence: () => Promise.resolve(options.high ?? { total: 0, items: [] }),
    entryCandidate: () => Promise.resolve({ igdbId: '42' }),
    resolveLink: (entryId, gameId) => {
      state.resolved.push([entryId, gameId]);
      return Promise.resolve();
    },
    reject: (entryId) => {
      state.rejected.push(entryId);
      return Promise.resolve();
    },
    recordHealth: vi.fn(() => Promise.resolve()),
    log: vi.fn(),
  };
  return state;
}

const ACCOUNT = '01920000-0000-7000-8000-00000000aaaa';
const ENTRY = '01920000-0000-7000-8000-00000000bbbb';

function entry(id: string, title: string, extra: Partial<QueueEntry> = {}): QueueEntry {
  return { id, title, year: null, refSource: null, refId: null, ...extra };
}

describe('pickSuggestion: títulos reais que não casavam (14.5)', () => {
  it('Miles Morales: expansão independente com o mesmo título, mesmo com o ano do PC', () => {
    const picked = pickSuggestion("Marvel's Spider-Man Miles Morales", 2022, [
      candidate({
        externalId: '1',
        title: "Marvel's Spider-Man",
        firstRelease: year(2018),
        platformExternalIds: [6],
      }),
      candidate({
        externalId: '2',
        title: "Marvel's Spider-Man: Miles Morales",
        kind: 'EXPANSION',
        firstRelease: year(2020),
        platformExternalIds: [6],
      }),
    ]);
    expect(picked?.id).toBe('2');
  });

  it('Minecraft: a edição no título do IGDB não impede', () => {
    const picked = pickSuggestion('Minecraft', 2011, [
      candidate({
        externalId: '10',
        title: 'Minecraft Dungeons',
        firstRelease: year(2020),
        platformExternalIds: [6],
      }),
      candidate({
        externalId: '11',
        title: 'Minecraft: Java Edition',
        firstRelease: year(2011),
        platformExternalIds: [6],
      }),
    ]);
    expect(picked?.id).toBe('11');
  });

  it('busca de novo com a variação quando o título inteiro não acha nada', async () => {
    const search = vi.fn((term: string) =>
      Promise.resolve(
        term === 'The Division 2'
          ? [
              candidate({
                externalId: '20',
                title: "Tom Clancy's The Division 2",
                firstRelease: year(2019),
                platformExternalIds: [6],
              }),
            ]
          : [],
      ),
    );
    const picked = await suggestWithVariants(
      "Tom Clancy's The Division 2 - Deluxe Edition",
      2019,
      search,
    );
    expect(search.mock.calls.map(([term]) => term)).toEqual([
      "Tom Clancy's The Division 2 - Deluxe Edition",
      "Tom Clancy's The Division 2",
      'The Division 2',
    ]);
    expect(picked?.id).toBe('20');
  });

  it('achou na primeira: nenhuma busca a mais', async () => {
    const search = vi.fn(() =>
      Promise.resolve([candidate({ externalId: '30', title: 'Hades', firstRelease: year(2020) })]),
    );
    await suggestWithVariants('Hades', 2020, search);
    expect(search).toHaveBeenCalledOnce();
  });
});

describe('handleLink', () => {
  it('pedido inválido e cota excedida', async () => {
    await expect(handleLink(fake({}).deps, { action: 'x' })).rejects.toBeInstanceOf(
      CatalogRequestError,
    );
    await expect(
      handleLink(fake({ allow: false }).deps, { action: 'run', accountId: ACCOUNT }),
    ).rejects.toMatchObject({ code: 'rate_limited' });
  });

  it('sem credencial do IGDB: indisponível, nada gravado', async () => {
    const f = fake({ configured: false });
    expect(await handleLink(f.deps, { action: 'run', accountId: ACCOUNT })).toMatchObject({
      status: 'unavailable',
      reason: 'unconfigured',
    });
    expect(f.recorded).toHaveLength(0);
  });

  it('appid exato liga ao catálogo, grava a ref e não faz busca por título', async () => {
    const search = vi.fn(() => []);
    const f = fake({
      entries: [entry('e1', 'Hades', { refSource: 'STEAM', refId: '1145360' })],
      bridge: { '1145360': '113112' },
      search,
    });
    const result = await handleLink(f.deps, { action: 'run', accountId: ACCOUNT });
    expect(result).toEqual({ status: 'ok', action: 'run', processed: 1, remaining: 0 });
    expect(f.ensured).toEqual(['113112']);
    expect(f.linked).toEqual([
      { store: 'STEAM', pairs: [{ gameId: 'game-113112', externalId: '1145360' }] },
    ]);
    expect(search).not.toHaveBeenCalled();
    expect(f.recorded[0]).toEqual([{ entryId: 'e1', candidate: null }]);
  });

  it('GOG também liga por id exato; sem par no IGDB cai para o título', async () => {
    const f = fake({
      entries: [
        entry('g1', 'Celeste', { refSource: 'GOG', refId: '111' }),
        entry('g2', 'Jogo Sem Id', { refSource: 'GOG', refId: '222' }),
      ],
      bridge: { '111': '1942' },
      search: (title) =>
        title === 'Jogo Sem Id'
          ? [candidate({ externalId: '77', title: 'Jogo Sem Id', firstRelease: year(2020) })]
          : [],
    });
    await handleLink(f.deps, { action: 'run', accountId: ACCOUNT });
    expect(f.linked[0]?.store).toBe('GOG');
    expect(f.recorded[0]).toEqual([
      { entryId: 'g1', candidate: null },
      { entryId: 'g2', candidate: { id: '77', title: 'Jogo Sem Id', year: 2020, coverUrl: null } },
    ]);
  });

  it('sem appid: título + ano vira sugestão (não cria jogo no catálogo)', async () => {
    const f = fake({
      entries: [entry('e1', 'Celeste', { year: 2018 })],
      search: () => [candidate({ externalId: '1942', title: 'Celeste', firstRelease: year(2018) })],
    });
    await handleLink(f.deps, { action: 'run', accountId: ACCOUNT });
    expect(f.recorded[0]?.[0]?.candidate?.id).toBe('1942');
    expect(f.ensured).toHaveLength(0);
  });

  it('falha do IGDB no meio do lote: grava o que já foi resolvido e pede para tentar de novo', async () => {
    const f = fake({
      entries: [entry('e1', 'Um'), entry('e2', 'Dois'), entry('e3', 'Três')],
      total: 40,
      failSearchAt: 3,
    });
    const result = await handleLink(f.deps, { action: 'run', accountId: ACCOUNT });
    expect(result).toEqual({
      status: 'unavailable',
      reason: 'unstable',
      processed: 2,
      remaining: 38,
    });
    expect(f.recorded[0]?.map((item) => item.entryId)).toEqual(['e1', 'e2']);
  });

  it('retomada: a fila vazia termina sem gravar nada', async () => {
    const f = fake({ entries: [], total: 0 });
    expect(await handleLink(f.deps, { action: 'run', accountId: ACCOUNT })).toEqual({
      status: 'ok',
      action: 'run',
      processed: 0,
      remaining: 0,
    });
    expect(f.recorded).toHaveLength(0);
    expect(BATCH_SIZE).toBeLessThanOrEqual(20);
  });

  it('suggest devolve um candidato por item, sem gravar nada', async () => {
    const f = fake({
      search: () => [candidate({ externalId: '5', title: 'Dredge', firstRelease: year(2023) })],
    });
    const result = await handleLink(f.deps, {
      action: 'suggest',
      items: [
        { key: 'a', title: 'Dredge', year: 2023 },
        { key: 'b', title: 'Qualquer outra coisa' },
      ],
    });
    expect(result).toMatchObject({
      status: 'ok',
      action: 'suggest',
      results: [
        { key: 'a', candidate: { id: '5' } },
        { key: 'b', candidate: null },
      ],
    });
    expect(f.recorded).toHaveLength(0);
  });

  it('suggest recusa lote grande demais', async () => {
    const items = Array.from({ length: 11 }, (_, index) => ({ key: String(index), title: 'X' }));
    await expect(handleLink(fake({}).deps, { action: 'suggest', items })).rejects.toBeInstanceOf(
      CatalogRequestError,
    );
  });

  it('accept importa o jogo do IGDB no catálogo e liga a entrada', async () => {
    const f = fake({});
    expect(await handleLink(f.deps, { action: 'accept', entryId: ENTRY })).toEqual({
      status: 'ok',
      action: 'accept',
      gameId: 'game-42',
    });
    expect(f.resolved).toEqual([[ENTRY, 'game-42']]);
  });

  it('accept de um id que o IGDB não tem mais: not_in_igdb', async () => {
    const f = fake({ catalog: {} });
    expect(await handleLink(f.deps, { action: 'accept', entryId: ENTRY })).toEqual({
      status: 'not_in_igdb',
    });
    expect(f.resolved).toHaveLength(0);
  });

  it('accept_high aceita só o lote de alta confiança e dispensa o que sumiu do IGDB', async () => {
    const f = fake({
      catalog: { '10': 'g10', '11': null },
      high: {
        total: 5,
        items: [
          { entryId: 'h1', igdbId: '10' },
          { entryId: 'h2', igdbId: '11' },
        ],
      },
    });
    const result = await handleLink(f.deps, { action: 'accept_high', accountId: ACCOUNT });
    expect(result).toEqual({ status: 'ok', action: 'accept_high', accepted: 1, remaining: 3 });
    expect(f.resolved).toEqual([['h1', 'g10']]);
    expect(f.rejected).toEqual(['h2']);
  });
});
