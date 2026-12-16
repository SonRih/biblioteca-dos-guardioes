import { vi } from 'vitest';

import type {
  CompletionRowResult,
  ImportSuggestion,
  ImportSummary,
  IntegrationAccount,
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
  };
}

export interface FakeIntegrationsOptions {
  accounts?: IntegrationAccount[];
  entries?: ReviewEntry[];
  suggestions?: ImportSuggestion[];
  /** Resultado fixo da Steam (padrão: ok com 3 jogos). */
  steamOutcome?: SteamOutcome;
  /** Status da prévia por título (padrão: NOT_FOUND). */
  completionStatus?: Record<string, CompletionRowResult['status']>;
}

/** Importação em memória: aceitar marca como importado; sem rede. */
export function createFakeIntegrations(options: FakeIntegrationsOptions = {}) {
  const accounts = [...(options.accounts ?? [])];
  let entries = [...(options.entries ?? [])];
  let suggestions = [...(options.suggestions ?? [])];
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
    previewCompletions: spy<IntegrationsPort['previewCompletions']>((rows) =>
      Promise.resolve(
        rows.map((row) => ({
          line: row.line,
          title: row.title,
          status: options.completionStatus?.[row.title] ?? 'NOT_FOUND',
          gameId: null,
          gameTitle: null,
          inLibrary: false,
        })),
      ),
    ),
    commitCompletions: spy<IntegrationsPort['commitCompletions']>((rows) =>
      Promise.resolve(
        rows.map((row) => ({
          line: row.line,
          title: row.title,
          status: options.completionStatus?.[row.title] === 'DUPLICATE' ? 'DUPLICATE' : 'IMPORTED',
          gameId: null,
          gameTitle: null,
          inLibrary: false,
        })),
      ),
    ),
    gameSources: spy<IntegrationsPort['gameSources']>(() => Promise.resolve([])),
  } satisfies IntegrationsPort;
  return { integrations };
}
