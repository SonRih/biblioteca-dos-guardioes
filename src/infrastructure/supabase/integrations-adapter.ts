import { FunctionsHttpError } from '@supabase/supabase-js';
import { z } from 'zod';

import { LibraryFailure } from '../../domain/library/types';
import type { IntegrationsPort } from '../../domain/ports/integrations-port';
import type {
  CompletionImportRow,
  CompletionRowResult,
  ImportSummary,
  ImportVisibilityOverview,
  IntegrationAccount,
  IgdbSuggestion,
  LinkAcceptOutcome,
  LinkOutcome,
  ManualGame,
  SuggestOutcome,
  ReviewEntry,
  SteamOutcome,
} from '../../domain/integrations/types';
import type { AppSupabaseClient } from './client';
import { run } from './library-adapter';

const summarySchema = z.object({
  account_id: z.string(),
  total: z.number(),
  linked: z.number(),
  suggested: z.number(),
  unmatched: z.number(),
  imported: z.number(),
  dismissed: z.number(),
  igdb_pending: z.number(),
  high_confidence: z.number(),
});

const visibilityEnum = z.enum(['PRIVATE', 'FRIENDS', 'PUBLIC']);
const importVisibilitySchema = z.object({
  games: z.number(),
  completions: z.number(),
  target_game: visibilityEnum,
  default_game: visibilityEnum,
  library_section: visibilityEnum,
  dismissed: z.boolean(),
});

const igdbSchema = z.object({
  id: z.string(),
  title: z.string(),
  year: z.number().nullable(),
  // Só a capa do domínio de imagens do IGDB (também validado no banco e na função).
  cover_url: z
    .string()
    .regex(/^https:\/\/images\.igdb\.com\//)
    .nullable(),
});

const toSuggestion = (raw: z.infer<typeof igdbSchema>): IgdbSuggestion => ({
  id: raw.id,
  title: raw.title,
  year: raw.year,
  coverUrl: raw.cover_url,
});

const reviewSchema = z.array(
  z.object({
    id: z.string(),
    title: z.string(),
    store: z.string(),
    playtime_seconds: z.number(),
    last_played_at: z.string().nullable(),
    release_year: z.number().nullable(),
    completed_hint: z.boolean(),
    favorite_hint: z.boolean(),
    match_status: z.enum(['EXACT', 'CONFIRMED', 'SUGGESTED', 'NONE']),
    state: z.enum(['PENDING', 'IMPORTED', 'DISMISSED']),
    igdb: igdbSchema.nullable(),
    igdb_checked: z.boolean(),
    app_type: z
      .enum(['GAME', 'DEMO', 'PROGRAM', 'DLC', 'SOUNDTRACK', 'OTHER'])
      .nullable()
      .optional(),
    high_confidence: z.boolean(),
    game: z
      .object({
        id: z.string(),
        title: z.string(),
        cover_url: z.string().nullable(),
        year: z.number().nullable(),
        is_manual: z.boolean(),
        in_library: z.boolean(),
      })
      .nullable(),
  }),
);

const acceptSchema = z.object({
  run_id: z.string().nullable(),
  created: z.number(),
  linked_existing: z.number(),
});

const lastRunSchema = z
  .object({
    id: z.string(),
    created_at: z.string(),
    games: z.number(),
    completions: z.number(),
  })
  .nullable();

const undoSchema = z.object({
  undone_games: z.number(),
  undone_completions: z.number(),
  kept: z.array(z.object({ title: z.string(), reason: z.string() })),
});

const resultsSchema = z.array(
  z.object({
    line: z.number(),
    title: z.string(),
    status: z.enum([
      'FOUND',
      'SUGGESTED',
      'NOT_FOUND',
      'DUPLICATE',
      'COMPLETABLE',
      'IMPORTED',
      'UPDATED',
      'SKIPPED',
    ]),
    game_id: z.string().nullable(),
    game_title: z.string().nullable(),
    in_library: z.boolean(),
    game_status: z.string().nullable(),
    game_rating_will_set: z.boolean(),
    status_pending: z.boolean(),
    fills: z.array(
      z.enum(['duration', 'rating', 'kind', 'mode', 'platform', 'note', 'partners', 'difficulty']),
    ),
    new_partners: z.array(z.string()).default([]),
    new_game: z.boolean(),
    marked_completed: z.boolean(),
  }),
);

const toResult = (row: z.infer<typeof resultsSchema>[number]): CompletionRowResult => ({
  line: row.line,
  title: row.title,
  status: row.status,
  gameId: row.game_id,
  gameTitle: row.game_title,
  inLibrary: row.in_library,
  gameStatus: row.game_status,
  gameRatingWillSet: row.game_rating_will_set,
  statusPending: row.status_pending,
  fills: row.fills,
  newPartners: row.new_partners,
  newGame: row.new_game,
  markedCompleted: row.marked_completed,
});

const toRpcRows = (rows: CompletionImportRow[]) =>
  rows.map((row) => ({
    line: row.line,
    title: row.title,
    date_on: row.date,
    precision: row.precision,
    platform: row.platform,
    platform_id: row.platformId ?? null,
    year: row.releaseYear ?? null,
    difficulty: row.difficulty ?? null,
    mode: row.mode,
    rating: row.rating,
    note: row.note,
    duration_seconds: row.durationSeconds ?? null,
    kind: row.kind ?? 'MAIN',
    partners: row.partners ?? [],
    mark_completed: row.markCompleted ?? false,
    game_id: row.gameId ?? null,
    create: row.create ?? false,
  }));

const sourcesSchema = z.array(
  z.object({
    source: z.enum(['STEAM', 'PLAYNITE', 'CSV']),
    store: z.string(),
    playtime_seconds: z.number(),
    last_played_at: z.string().nullable(),
    synced_at: z.string().nullable().optional(),
    playtime_2weeks_seconds: z.number().nullable().optional(),
  }),
);

interface AccountRow {
  id: string;
  source: IntegrationAccount['source'];
  display_name: string | null;
  external_account_id: string;
  status: IntegrationAccount['status'];
  last_sync_at: string | null;
  last_error_code: string | null;
  sync_on_open?: boolean;
  steam_level?: number | null;
  steam_account_created_at?: string | null;
}

const toAccount = (row: AccountRow): IntegrationAccount => ({
  id: row.id,
  source: row.source,
  displayName: row.display_name,
  externalAccountId: row.external_account_id,
  status: row.status,
  lastSyncAt: row.last_sync_at,
  lastErrorCode: row.last_error_code,
  syncOnOpen: row.sync_on_open ?? false,
  steamLevel: row.steam_level ?? null,
  steamAccountCreatedAt: row.steam_account_created_at ?? null,
});

const toSummary = (raw: unknown): ImportSummary => {
  const s = summarySchema.parse(raw);
  return {
    accountId: s.account_id,
    total: s.total,
    linked: s.linked,
    suggested: s.suggested,
    unmatched: s.unmatched,
    imported: s.imported,
    dismissed: s.dismissed,
    igdbPending: s.igdb_pending,
    highConfidence: s.high_confidence,
  };
};

const steamSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), games: z.number() }),
  z.object({
    status: z.literal('error'),
    code: z.enum([
      'invalid_profile',
      'profile_not_found',
      'profile_private',
      'unavailable',
      'rate_limited',
      'not_configured',
      'not_connected',
    ]),
  }),
]);

async function invokeSteam(client: AppSupabaseClient, body: object): Promise<SteamOutcome> {
  let response: { data: unknown; error: unknown };
  try {
    response = await client.functions.invoke('steam-sync', { method: 'POST', body });
  } catch {
    throw new LibraryFailure('network');
  }
  if (response.error) {
    throw new LibraryFailure('network');
  }
  const parsed = steamSchema.safeParse(response.data);
  if (!parsed.success) {
    throw new LibraryFailure('unknown');
  }
  return parsed.data;
}

const reasonSchema = z.enum(['unconfigured', 'unstable']);
const suggestionSchema = z.object({
  id: z.string(),
  title: z.string(),
  year: z.number().nullable(),
  coverUrl: z
    .string()
    .regex(/^https:\/\/images\.igdb\.com\//)
    .nullable(),
});

const linkSchema = z.union([
  z.object({ status: z.literal('ok'), processed: z.number(), remaining: z.number() }),
  z.object({
    status: z.literal('ok'),
    action: z.literal('accept_high'),
    accepted: z.number(),
    remaining: z.number(),
  }),
  z.object({
    status: z.literal('unavailable'),
    reason: reasonSchema,
    processed: z.number(),
    remaining: z.number(),
  }),
]);

const acceptLinkSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), gameId: z.string() }),
  z.object({ status: z.literal('not_in_igdb') }),
  z.object({ status: z.literal('unavailable'), reason: reasonSchema }),
]);

const suggestSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('ok'),
    results: z.array(z.object({ key: z.string(), candidate: suggestionSchema.nullable() })),
  }),
  z.object({ status: z.literal('unavailable'), reason: reasonSchema }),
]);

const manualGamesSchema = z.array(
  z.object({
    game_id: z.string(),
    user_game_id: z.string(),
    title: z.string(),
    year: z.number().nullable(),
  }),
);

type FunctionResult =
  { kind: 'data'; data: unknown } | { kind: 'rate_limited' } | { kind: 'not_found' };

/** `import-link`: 429 (cota) e 404 são resultados esperados; o resto é falha de rede. */
async function invokeLink(client: AppSupabaseClient, body: object): Promise<FunctionResult> {
  let response: { data: unknown; error: unknown };
  try {
    response = await client.functions.invoke('import-link', { method: 'POST', body });
  } catch {
    throw new LibraryFailure('network');
  }
  if (response.error) {
    if (response.error instanceof FunctionsHttpError) {
      const status = (response.error.context as Response).status;
      if (status === 429) return { kind: 'rate_limited' };
      if (status === 404) return { kind: 'not_found' };
      throw new LibraryFailure('unknown');
    }
    throw new LibraryFailure('network');
  }
  return { kind: 'data', data: response.data };
}

/** Integrações (ADR-061): RPCs do dono; as credenciais não passam pelo cliente. */
export function createSupabaseIntegrationsAdapter(client: AppSupabaseClient): IntegrationsPort {
  return {
    async listAccounts() {
      const { data } = await run(() =>
        client
          .from('integration_accounts')
          .select(
            'id, source, display_name, external_account_id, status, last_sync_at, last_error_code, sync_on_open, steam_level, steam_account_created_at',
          )
          .order('created_at'),
      );
      return (data ?? []).map(toAccount);
    },

    async connect(source, externalAccountId, displayName) {
      const { data } = await run(() =>
        client.rpc('integration_upsert_account', {
          p_source: source,
          p_external_account_id: externalAccountId,
          p_display_name: displayName,
        }),
      );
      return toAccount(data as AccountRow);
    },

    async disconnect(source, removeStaging) {
      await run(() =>
        client.rpc('disconnect_integration', { p_source: source, p_remove_staging: removeStaging }),
      );
    },

    async stage(accountId, entries) {
      const { data } = await run(() =>
        client.rpc('import_stage_entries', {
          p_account_id: accountId,
          p_entries: entries.map((entry) => ({
            id: entry.id,
            title: entry.title,
            store: entry.store,
            platform_hint: entry.platformHint ?? null,
            ref_source: entry.refSource ?? null,
            ref_id: entry.refId ?? null,
            release_year: entry.releaseYear ?? null,
            playtime_seconds: String(Math.max(0, Math.floor(entry.playtimeSeconds))),
            last_played_at: entry.lastPlayedAt ?? null,
            completed_hint: entry.completedHint ?? false,
            favorite_hint: entry.favoriteHint ?? false,
          })),
        }),
      );
      return toSummary(data);
    },

    async summary(accountId) {
      const { data } = await run(() => client.rpc('import_summary', { p_account_id: accountId }));
      return toSummary(data);
    },

    async review(accountId, filter, limit, offset) {
      const { data } = await run(() =>
        client.rpc('import_review', {
          p_account_id: accountId,
          p_filter: filter,
          p_limit: limit,
          p_offset: offset,
        }),
      );
      return reviewSchema.parse(data).map((row): ReviewEntry => ({
        id: row.id,
        title: row.title,
        store: row.store,
        playtimeSeconds: row.playtime_seconds,
        lastPlayedAt: row.last_played_at,
        releaseYear: row.release_year,
        completedHint: row.completed_hint,
        favoriteHint: row.favorite_hint,
        matchStatus: row.match_status,
        state: row.state,
        igdb: row.igdb && toSuggestion(row.igdb),
        igdbChecked: row.igdb_checked,
        appType: row.app_type ?? null,
        highConfidence: row.high_confidence,
        game: row.game && {
          id: row.game.id,
          title: row.game.title,
          coverUrl: row.game.cover_url,
          year: row.game.year,
          isManual: row.game.is_manual,
          inLibrary: row.game.in_library,
        },
      }));
    },

    async resolveEntry(entryId, action, gameId) {
      await run(() =>
        client.rpc('import_resolve_entry', {
          p_entry_id: entryId,
          p_action: action,
          p_game_id: gameId,
        }),
      );
    },

    async accept(accountId, entryIds, status) {
      const { data } = await run(() =>
        client.rpc('import_accept', {
          p_account_id: accountId,
          p_entry_ids: entryIds ?? undefined,
          p_status: status,
        }),
      );
      const r = acceptSchema.parse(data);
      return { runId: r.run_id, created: r.created, linkedExisting: r.linked_existing };
    },

    async listSuggestions() {
      const { data } = await run(() =>
        client
          .from('import_suggestions')
          .select('id, kind, payload')
          .eq('status', 'PENDING')
          .in('kind', ['MARK_COMPLETED', 'OTHER'])
          .order('created_at'),
      );
      return (data ?? []).map((row) => {
        const payload = z
          .object({
            title: z.string().optional(),
            source: z.string().optional(),
            hint: z.string().optional(),
          })
          .safeParse(row.payload);
        const p = payload.success ? payload.data : {};
        return {
          id: row.id,
          kind: row.kind,
          title: p.title ?? '',
          source: p.source ?? null,
          hint: p.hint ?? null,
        };
      });
    },

    async resolveSuggestion(suggestionId, accept) {
      await run(() =>
        client.rpc('import_resolve_suggestion', {
          p_suggestion_id: suggestionId,
          p_accept: accept,
        }),
      );
    },

    async lastRun() {
      const { data } = await run(() => client.rpc('import_last_run'));
      const r = lastRunSchema.parse(data);
      return r && { id: r.id, createdAt: r.created_at, games: r.games, completions: r.completions };
    },

    async listRuns(limit) {
      const { data } = await run(() =>
        client
          .from('import_runs')
          .select(
            'id, created_at, undone_at, created_user_game_ids, created_completion_ids, account:integration_accounts(source)',
          )
          .order('created_at', { ascending: false })
          .limit(limit),
      );
      return (data ?? [])
        .map((row) => ({
          id: row.id,
          createdAt: row.created_at,
          source: row.account?.source ?? null,
          games: row.created_user_game_ids.length,
          completions: row.created_completion_ids.length,
          undone: row.undone_at !== null,
        }))
        .filter((item) => item.games > 0 || item.completions > 0);
    },

    async undoLast() {
      const { data } = await run(() => client.rpc('import_undo_last'));
      const r = undoSchema.parse(data);
      return {
        undoneGames: r.undone_games,
        undoneCompletions: r.undone_completions,
        kept: r.kept,
      };
    },

    async igdbSearchBatch(accountId): Promise<LinkOutcome> {
      const result = await invokeLink(client, { action: 'run', accountId });
      if (result.kind === 'rate_limited') return { status: 'rate_limited' };
      if (result.kind === 'not_found') throw new LibraryFailure('unknown');
      const parsed = linkSchema.safeParse(result.data);
      if (!parsed.success) throw new LibraryFailure('unknown');
      const value = parsed.data;
      return value.status === 'ok' && 'accepted' in value
        ? { status: 'ok', processed: value.accepted, remaining: value.remaining }
        : value;
    },

    async igdbAcceptHigh(accountId): Promise<LinkOutcome> {
      const result = await invokeLink(client, { action: 'accept_high', accountId });
      if (result.kind === 'rate_limited') return { status: 'rate_limited' };
      if (result.kind === 'not_found') throw new LibraryFailure('unknown');
      const parsed = linkSchema.safeParse(result.data);
      if (!parsed.success) throw new LibraryFailure('unknown');
      const value = parsed.data;
      return value.status === 'ok' && 'accepted' in value
        ? { status: 'ok', processed: value.accepted, remaining: value.remaining }
        : value;
    },

    async igdbAcceptEntry(entryId): Promise<LinkAcceptOutcome> {
      const result = await invokeLink(client, { action: 'accept', entryId });
      if (result.kind === 'rate_limited') return { status: 'rate_limited' };
      if (result.kind === 'not_found') return { status: 'not_found' };
      const parsed = acceptLinkSchema.safeParse(result.data);
      if (!parsed.success) throw new LibraryFailure('unknown');
      return parsed.data;
    },

    async igdbReject(entryId) {
      await run(() => client.rpc('import_igdb_reject', { p_entry_id: entryId }));
    },

    async igdbSuggest(items): Promise<SuggestOutcome> {
      const result = await invokeLink(client, { action: 'suggest', items });
      if (result.kind === 'rate_limited') return { status: 'rate_limited' };
      if (result.kind === 'not_found') throw new LibraryFailure('unknown');
      const parsed = suggestSchema.safeParse(result.data);
      if (!parsed.success) throw new LibraryFailure('unknown');
      return parsed.data;
    },

    async manualGames(limit, offset): Promise<ManualGame[]> {
      const { data } = await run(() =>
        client.rpc('import_manual_games', { p_limit: limit, p_offset: offset }),
      );
      return manualGamesSchema.parse(data).map((row) => ({
        gameId: row.game_id,
        userGameId: row.user_game_id,
        title: row.title,
        year: row.year,
      }));
    },

    async steamConnect(profile) {
      return invokeSteam(client, { action: 'connect', profile });
    },

    async steamSync() {
      return invokeSteam(client, { action: 'sync' });
    },

    async setSyncOnOpen(accountId, enabled) {
      await run(() =>
        client.rpc('set_sync_on_open', { p_account_id: accountId, p_enabled: enabled }),
      );
    },

    async importVisibilityOverview(): Promise<ImportVisibilityOverview> {
      const { data } = await run(() => client.rpc('import_visibility_overview'));
      const row = importVisibilitySchema.parse(data);
      return {
        games: row.games,
        completions: row.completions,
        targetGame: row.target_game,
        defaultGame: row.default_game,
        librarySection: row.library_section,
        dismissed: row.dismissed,
      };
    },

    async applyImportVisibilityDefault() {
      const { data } = await run(() => client.rpc('apply_import_visibility_default'));
      const row = z.object({ games: z.number(), completions: z.number() }).parse(data);
      return row.games + row.completions;
    },

    async dismissImportVisibilityPrompt() {
      await run(() => client.rpc('dismiss_import_visibility_prompt'));
    },

    async previewCompletions(rows) {
      const { data } = await run(() =>
        client.rpc('import_completions', { p_rows: toRpcRows(rows), p_commit: false }),
      );
      return resultsSchema.parse(data).map(toResult);
    },

    async commitCompletions(rows, runId) {
      const { data } = await run(() =>
        client.rpc('import_completions', {
          p_rows: toRpcRows(rows),
          p_commit: true,
          p_run_id: runId,
        }),
      );
      return resultsSchema.parse(data).map(toResult);
    },

    async gameSources(userGameId) {
      const { data } = await run(() =>
        client.rpc('game_import_sources', { p_user_game_id: userGameId }),
      );
      return sourcesSchema.parse(data).map((row) => ({
        source: row.source,
        store: row.store,
        playtimeSeconds: row.playtime_seconds,
        lastPlayedAt: row.last_played_at,
        syncedAt: row.synced_at ?? null,
        playtime2WeeksSeconds: row.playtime_2weeks_seconds ?? null,
      }));
    },
  };
}
