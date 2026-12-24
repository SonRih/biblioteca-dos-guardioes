import { vi } from 'vitest';

import type {
  ImportVisibilityOverview,
  CompletionRowResult,
  IgdbSuggestion,
  ImportSuggestion,
  ImportSummary,
  GameSourceTime,
  IntegrationAccount,
  ManualGame,
  ReviewEntry,
  SteamOutcome,
} from '../../domain/integrations/types';
import type { IntegrationsPort } from '../../domain/ports/integrations-port';

export function reviewEntry(overrides: Partial<ReviewEntry> = {}): ReviewEntry {
  return {
    id: 'e1',
    title: 'Hades',
    store: 'steam',
    playtimeSeconds: 36000,
    lastPlayedAt: null,
    releaseYear: 2020,
    completedHint: false,
    favoriteHint: false,
    matchStatus: 'EXACT',
    state: 'PENDING',
    igdb: null,
    igdbChecked: false,
    appType: null,
    highConfidence: false,
    game: {
      id: 'g1',
      title: 'Hades',
      coverUrl: null,
      year: 2020,
      isManual: false,
      inLibrary: false,
    },
    ...overrides,
  };
}

export function integrationAccount(
  overrides: Partial<IntegrationAccount> = {},
): IntegrationAccount {
  return {
    id: 'acc-1',
    source: 'PLAYNITE',
    displayName: 'Playnite',
    externalAccountId: 'playnite',
    status: 'CONNECTED',
    lastSyncAt: null,
    lastErrorCode: null,
    syncOnOpen: false,
    steamLevel: null,
    steamAccountCreatedAt: null,
    ...overrides,
  };
}

function summaryOf(accountId: string, entries: ReviewEntry[]): ImportSummary {
  const pending = (status: ReviewEntry['matchStatus']) =>
    entries.filter((e) => e.state === 'PENDING' && e.matchStatus === status).length;
  return {
    accountId,
    total: entries.length,
    linked: pending('EXACT') + pending('CONFIRMED'),
    suggested: pending('SUGGESTED'),
    unmatched: pending('NONE'),
    imported: entries.filter((e) => e.state === 'IMPORTED').length,
    dismissed: entries.filter((e) => e.state === 'DISMISSED').length,
    igdbPending: entries.filter(
      (e) => e.state === 'PENDING' && e.matchStatus === 'NONE' && !e.igdbChecked,
    ).length,
    highConfidence: entries.filter((e) => e.state === 'PENDING' && e.highConfidence).length,
  };
}

const normalized = (title: string) =>
  title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export interface FakeIntegrationsOptions {
  accounts?: IntegrationAccount[];
  entries?: ReviewEntry[];
  suggestions?: ImportSuggestion[];
  /** Resultado fixo da Steam (padrão: ok com 3 jogos). */
  steamOutcome?: SteamOutcome;
  /** Status da prévia por título (padrão: NOT_FOUND). */
  completionStatus?: Record<string, CompletionRowResult['status']>;
  /** Campos extras do resultado da prévia/confirmação, por título (jogo na biblioteca, fills…). */
  completionExtras?: Record<string, Partial<CompletionRowResult>>;
  /**
   * Busca no IGDB por título: 'exact' = vínculo exato; objeto = sugestão; ausente = sem par.
   * Também responde ao `igdbSuggest`.
   */
  igdbLookup?: Record<string, 'exact' | IgdbSuggestion>;
  /** Tempo por loja devolvido por `gameSources` (padrão: nenhum). */
  gameSources?: GameSourceTime[];
  /** O IGDB não responde (a busca em lote volta "unavailable"). */
  igdbDown?: boolean;
  /** Jogos manuais da biblioteca. */
  manualGames?: ManualGame[];
  /** Aviso de importados mais restritos que o padrão (Fase 13.1A). */
  importVisibility?: Partial<ImportVisibilityOverview>;
}

/** Importação em memória: aceitar marca como importado; sem rede. */
export function createFakeIntegrations(options: FakeIntegrationsOptions = {}) {
  const accounts = [...(options.accounts ?? [])];
  let entries = [...(options.entries ?? [])];
  let suggestions = [...(options.suggestions ?? [])];
  let importVisibility: ImportVisibilityOverview = {
    games: 0,
    completions: 0,
    targetGame: 'FRIENDS',
    defaultGame: 'FRIENDS',
    librarySection: 'FRIENDS',
    dismissed: false,
    ...options.importVisibility,
  };
  let lastRun: { id: string; createdAt: string; games: number; completions: number } | null = null;

  const spy = <T extends (...args: never[]) => unknown>(impl: T) => vi.fn(impl);
  const integrations = {
    listAccounts: spy<IntegrationsPort['listAccounts']>(() => Promise.resolve([...accounts])),
    connect: spy<IntegrationsPort['connect']>((source, externalAccountId, displayName) => {
      const account = integrationAccount({
        id: `acc-${String(accounts.length + 1)}`,
        source,
        externalAccountId,
        displayName: displayName ?? null,
      });
      accounts.push(account);
      return Promise.resolve(account);
    }),
    disconnect: spy<IntegrationsPort['disconnect']>((source) => {
      const index = accounts.findIndex((a) => a.source === source);
      const found = accounts[index];
      if (found) accounts[index] = { ...found, status: 'DISCONNECTED' };
      return Promise.resolve();
    }),
    stage: spy<IntegrationsPort['stage']>((id) => Promise.resolve(summaryOf(id, entries))),
    summary: spy<IntegrationsPort['summary']>((id) => Promise.resolve(summaryOf(id, entries))),
    review: spy<IntegrationsPort['review']>((_id, filter, limit, offset) => {
      const keep = (e: ReviewEntry) =>
        filter === 'linked'
          ? e.state === 'PENDING' && (e.matchStatus === 'EXACT' || e.matchStatus === 'CONFIRMED')
          : filter === 'suggested'
            ? e.state === 'PENDING' && e.matchStatus === 'SUGGESTED'
            : filter === 'unmatched'
              ? e.state === 'PENDING' && e.matchStatus === 'NONE'
              : filter === 'imported'
                ? e.state === 'IMPORTED'
                : e.state === 'DISMISSED';
      return Promise.resolve(entries.filter(keep).slice(offset, offset + limit));
    }),
    resolveEntry: spy<IntegrationsPort['resolveEntry']>((entryId, action) => {
      entries = entries.map((e) =>
        e.id !== entryId
          ? e
          : action === 'confirm'
            ? { ...e, matchStatus: 'CONFIRMED' }
            : action === 'dismiss'
              ? { ...e, state: 'DISMISSED' }
              : action === 'restore'
                ? { ...e, state: 'PENDING' }
                : { ...e, matchStatus: 'CONFIRMED' },
      );
      return Promise.resolve();
    }),
    accept: spy<IntegrationsPort['accept']>((_id, entryIds) => {
      const picked = entries.filter(
        (e) =>
          e.state === 'PENDING' &&
          (e.matchStatus === 'EXACT' || e.matchStatus === 'CONFIRMED') &&
          (!entryIds || entryIds.includes(e.id)),
      );
      entries = entries.map((e) => (picked.includes(e) ? { ...e, state: 'IMPORTED' } : e));
      lastRun = picked.length
        ? { id: 'run-1', createdAt: '2026-12-16T12:00:00Z', games: picked.length, completions: 0 }
        : lastRun;
      return Promise.resolve({
        runId: picked.length ? 'run-1' : null,
        created: picked.length,
        linkedExisting: 0,
      });
    }),
    listSuggestions: spy<IntegrationsPort['listSuggestions']>(() =>
      Promise.resolve([...suggestions]),
    ),
    resolveSuggestion: spy<IntegrationsPort['resolveSuggestion']>((id) => {
      suggestions = suggestions.filter((s) => s.id !== id);
      return Promise.resolve();
    }),
    lastRun: spy<IntegrationsPort['lastRun']>(() => Promise.resolve(lastRun)),
    listRuns: spy<IntegrationsPort['listRuns']>(() =>
      Promise.resolve(lastRun ? [{ ...lastRun, source: 'STEAM', undone: false }] : []),
    ),
    undoLast: spy<IntegrationsPort['undoLast']>(() => {
      entries = entries.map((e) => (e.state === 'IMPORTED' ? { ...e, state: 'PENDING' } : e));
      const games = lastRun?.games ?? 0;
      lastRun = null;
      return Promise.resolve({ undoneGames: games, undoneCompletions: 0, kept: [] });
    }),
    steamConnect: spy<IntegrationsPort['steamConnect']>((profile) => {
      if (options.steamOutcome?.status === 'error') {
        return Promise.resolve(options.steamOutcome);
      }
      accounts.push(
        integrationAccount({
          id: 'acc-steam',
          source: 'STEAM',
          displayName: 'Steam',
          externalAccountId: profile,
          lastSyncAt: '2026-12-16T12:00:00Z',
        }),
      );
      return Promise.resolve(options.steamOutcome ?? { status: 'ok', games: 3 });
    }),
    steamSync: spy<IntegrationsPort['steamSync']>(() =>
      Promise.resolve(options.steamOutcome ?? { status: 'ok', games: 3 }),
    ),
    setSyncOnOpen: spy<IntegrationsPort['setSyncOnOpen']>(() => Promise.resolve()),
    importVisibilityOverview: spy<IntegrationsPort['importVisibilityOverview']>(() =>
      Promise.resolve({ ...importVisibility }),
    ),
    applyImportVisibilityDefault: spy<IntegrationsPort['applyImportVisibilityDefault']>(() => {
      const changed = importVisibility.games + importVisibility.completions;
      importVisibility = { ...importVisibility, games: 0, completions: 0, dismissed: true };
      return Promise.resolve(changed);
    }),
    dismissImportVisibilityPrompt: spy<IntegrationsPort['dismissImportVisibilityPrompt']>(() => {
      importVisibility = { ...importVisibility, dismissed: true };
      return Promise.resolve();
    }),
    previewCompletions: spy<IntegrationsPort['previewCompletions']>((rows) =>
      Promise.resolve(
        rows.map((row) => ({
          line: row.line,
          title: row.title,
          status: options.completionStatus?.[row.title] ?? 'NOT_FOUND',
          gameId: null,
          gameTitle: null,
          inLibrary: false,
          gameStatus: null,
          gameRatingWillSet: false,
          statusPending: false,
          fills: [],
          // Todo "Com quem" é nome novo no fake (nenhum companheiro cadastrado).
          newPartners: row.partners ?? [],
          newGame: false,
          markedCompleted: false,
          ...options.completionExtras?.[row.title],
        })),
      ),
    ),
    commitCompletions: spy<IntegrationsPort['commitCompletions']>((rows) =>
      Promise.resolve(
        rows.map((row): CompletionRowResult => {
          const preset = options.completionStatus?.[row.title];
          const extras = options.completionExtras?.[row.title];
          const inLibrary = extras?.inLibrary ?? false;
          return {
            line: row.line,
            title: row.title,
            status:
              preset === 'DUPLICATE'
                ? 'DUPLICATE'
                : preset === 'COMPLETABLE'
                  ? 'UPDATED'
                  : 'IMPORTED',
            gameId: null,
            gameTitle: null,
            inLibrary,
            gameStatus: extras?.gameStatus ?? null,
            gameRatingWillSet: false,
            statusPending: extras?.statusPending ?? false,
            fills: [],
            newPartners: [],
            newGame: !inLibrary && preset !== 'DUPLICATE',
            markedCompleted: inLibrary && (row.markCompleted ?? false),
          };
        }),
      ),
    ),
    igdbSearchBatch: spy<IntegrationsPort['igdbSearchBatch']>(() => {
      const todo = entries.filter(
        (e) => e.state === 'PENDING' && e.matchStatus === 'NONE' && !e.igdbChecked,
      );
      if (options.igdbDown) {
        return Promise.resolve({
          status: 'unavailable',
          reason: 'unstable',
          processed: 0,
          remaining: todo.length,
        });
      }
      const batch = todo.slice(0, 15);
      entries = entries.map((e): ReviewEntry => {
        if (!batch.includes(e)) return e;
        const found = options.igdbLookup?.[e.title];
        if (found === 'exact') {
          return {
            ...e,
            igdbChecked: true,
            matchStatus: 'EXACT',
            game: {
              id: `g-${e.id}`,
              title: e.title,
              coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/fake.jpg',
              year: e.releaseYear,
              isManual: false,
              inLibrary: false,
            },
          };
        }
        if (found) {
          return {
            ...e,
            igdbChecked: true,
            matchStatus: 'SUGGESTED',
            igdb: found,
            highConfidence:
              normalized(found.title) === normalized(e.title) &&
              found.year !== null &&
              found.year === e.releaseYear,
          };
        }
        return { ...e, igdbChecked: true };
      });
      return Promise.resolve({
        status: 'ok',
        processed: batch.length,
        remaining: todo.length - batch.length,
      });
    }),
    igdbAcceptEntry: spy<IntegrationsPort['igdbAcceptEntry']>((entryId) => {
      const entry = entries.find((e) => e.id === entryId);
      if (!entry?.igdb) return Promise.resolve({ status: 'not_found' });
      const igdb = entry.igdb;
      entries = entries.map((e) =>
        e.id === entryId
          ? {
              ...e,
              matchStatus: 'CONFIRMED',
              igdb: null,
              highConfidence: false,
              game: {
                id: `igdb-${igdb.id}`,
                title: igdb.title,
                coverUrl: igdb.coverUrl,
                year: igdb.year,
                isManual: false,
                inLibrary: false,
              },
            }
          : e,
      );
      return Promise.resolve({ status: 'ok', gameId: `igdb-${igdb.id}` });
    }),
    igdbAcceptHigh: spy<IntegrationsPort['igdbAcceptHigh']>(() => {
      const all = entries.filter((e) => e.state === 'PENDING' && e.highConfidence && e.igdb);
      const batch = all.slice(0, 10);
      entries = entries.map((e) => {
        const igdb = e.igdb;
        return batch.includes(e) && igdb
          ? {
              ...e,
              matchStatus: 'CONFIRMED',
              igdb: null,
              highConfidence: false,
              game: {
                id: `igdb-${igdb.id}`,
                title: igdb.title,
                coverUrl: igdb.coverUrl,
                year: igdb.year,
                isManual: false,
                inLibrary: false,
              },
            }
          : e;
      });
      return Promise.resolve({
        status: 'ok',
        processed: batch.length,
        remaining: all.length - batch.length,
      });
    }),
    igdbReject: spy<IntegrationsPort['igdbReject']>((entryId) => {
      entries = entries.map((e) =>
        e.id === entryId
          ? { ...e, matchStatus: 'NONE', igdb: null, highConfidence: false, igdbChecked: true }
          : e,
      );
      return Promise.resolve();
    }),
    igdbSuggest: spy<IntegrationsPort['igdbSuggest']>((items) => {
      if (options.igdbDown) return Promise.resolve({ status: 'unavailable', reason: 'unstable' });
      return Promise.resolve({
        status: 'ok',
        results: items.map((item) => {
          const found = options.igdbLookup?.[item.title];
          return { key: item.key, candidate: found && found !== 'exact' ? found : null };
        }),
      });
    }),
    manualGames: spy<IntegrationsPort['manualGames']>((limit, offset) =>
      Promise.resolve((options.manualGames ?? []).slice(offset, offset + limit)),
    ),
    gameSources: spy<IntegrationsPort['gameSources']>(() =>
      Promise.resolve(options.gameSources ?? []),
    ),
  } satisfies IntegrationsPort;
  return { integrations };
}
