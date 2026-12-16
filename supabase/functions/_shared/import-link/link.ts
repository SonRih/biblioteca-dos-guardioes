/**
 * Caso de uso "procurar no IGDB os jogos sem par da biblioteca" (ADR-065). Sem I/O próprio:
 * fonte, catálogo, cota e banco chegam injetados. O resultado é vínculo EXATO (appid/GOG) ou
 * SUGESTÃO por título + ano; nada aqui altera status, conclusões, notas ou XP.
 */
import { z } from 'npm:zod@4.6.6';

import { CatalogRequestError } from '../catalog/search.ts';
import {
  SourceUnavailable,
  type MetadataCandidate,
  type UnavailableReason,
} from '../catalog/types.ts';
import { pickSuggestion, type IgdbSuggestion } from './pick.ts';

export type RefStore = 'STEAM' | 'GOG';

export interface QueueEntry {
  id: string;
  title: string;
  year: number | null;
  refSource: RefStore | null;
  refId: string | null;
}

export interface RecordResult {
  entryId: string;
  candidate: IgdbSuggestion | null;
}

export interface LinkDeps {
  /** `false` quando não há credencial do IGDB neste ambiente. */
  configured: boolean;
  /** Cota por usuário; `false` = excedeu. */
  allow(): Promise<boolean>;
  /** Próximas entradas sem par ainda não procuradas e quantas faltam no total. */
  queue(accountId: string, limit: number): Promise<{ entries: QueueEntry[]; total: number }>;
  /** id da loja → id do jogo no IGDB (`external_games`). */
  bridge(store: RefStore, refIds: string[]): Promise<Map<string, string>>;
  /** Jogo do catálogo para o id do IGDB (importa se faltar; idempotente). `null` = o IGDB não tem. */
  ensureGame(igdbId: string): Promise<string | null>;
  linkRefs(store: RefStore, pairs: { gameId: string; externalId: string }[]): Promise<void>;
  search(title: string): Promise<MetadataCandidate[]>;
  record(accountId: string, results: RecordResult[]): Promise<void>;
  highConfidence(
    accountId: string,
    limit: number,
  ): Promise<{ total: number; items: { entryId: string; igdbId: string }[] }>;
  entryCandidate(entryId: string): Promise<{ igdbId: string } | null>;
  /** Liga a entrada ao jogo do catálogo (RPC `import_resolve_entry`, ação `link`). */
  resolveLink(entryId: string, gameId: string): Promise<void>;
  /** "Não é este": a entrada volta para "sem par" (RPC `import_igdb_reject`). */
  reject(entryId: string): Promise<void>;
  recordHealth(ok: boolean, code: string | null): Promise<void>;
  log(event: string, fields: Record<string, string | number | boolean>): void;
}

/** Entradas por chamada: o IGDB aceita ~4 requisições/s, e a função precisa terminar a tempo. */
export const BATCH_SIZE = 15;
export const ACCEPT_BATCH_SIZE = 10;
export const SUGGEST_MAX_ITEMS = 10;

const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);

export const linkRequestSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('run'), accountId: uuid }),
  z.object({ action: z.literal('accept'), entryId: uuid }),
  z.object({ action: z.literal('accept_high'), accountId: uuid }),
  z.object({
    action: z.literal('suggest'),
    items: z
      .array(
        z.object({
          key: z.string().min(1).max(40),
          title: z.string().trim().min(1).max(300),
          year: z.number().int().min(1950).max(2100).nullish(),
        }),
      )
      .min(1)
      .max(SUGGEST_MAX_ITEMS),
  }),
]);

export type LinkRequest = z.infer<typeof linkRequestSchema>;

export type LinkResponse =
  | { status: 'ok'; action: 'run'; processed: number; remaining: number }
  | { status: 'ok'; action: 'accept'; gameId: string }
  | { status: 'ok'; action: 'accept_high'; accepted: number; remaining: number }
  | {
      status: 'ok';
      action: 'suggest';
      results: { key: string; candidate: IgdbSuggestion | null }[];
    }
  | {
      status: 'unavailable';
      reason: UnavailableReason;
      processed: number;
      remaining: number;
    }
  | { status: 'not_in_igdb' };

async function guarded<T>(deps: LinkDeps, call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    if (error instanceof SourceUnavailable) {
      deps.log('import_link_source_unavailable', { reason: error.reason, code: error.code });
      if (error.reason === 'unstable') {
        await deps.recordHealth(false, error.code).catch(() => undefined);
      }
    }
    throw error;
  }
}

/** Um lote: vínculo exato por appid/GOG e, para o resto, o melhor candidato por título + ano. */
async function runBatch(deps: LinkDeps, accountId: string): Promise<LinkResponse> {
  const { entries, total } = await deps.queue(accountId, BATCH_SIZE);
  if (entries.length === 0) {
    return { status: 'ok', action: 'run', processed: 0, remaining: 0 };
  }
  const results: RecordResult[] = [];
  const handled = new Set<string>();
  let failure: SourceUnavailable | null = null;
  try {
    await guarded(deps, async () => {
      for (const store of ['STEAM', 'GOG'] as const) {
        const group = entries.filter((entry) => entry.refSource === store && entry.refId);
        if (group.length === 0) {
          continue;
        }
        const bridge = await deps.bridge(
          store,
          group.map((entry) => entry.refId ?? ''),
        );
        const gameByIgdb = new Map<string, string>();
        for (const igdbId of new Set(bridge.values())) {
          const gameId = await deps.ensureGame(igdbId);
          if (gameId) {
            gameByIgdb.set(igdbId, gameId);
          }
        }
        const pairs: { gameId: string; externalId: string }[] = [];
        const linked: string[] = [];
        for (const entry of group) {
          const igdbId = bridge.get(entry.refId ?? '');
          const gameId = igdbId ? gameByIgdb.get(igdbId) : undefined;
          if (gameId && entry.refId) {
            pairs.push({ gameId, externalId: entry.refId });
            linked.push(entry.id);
          }
        }
        if (pairs.length > 0) {
          await deps.linkRefs(store, pairs);
          // Só depois de gravar o vínculo a entrada conta como resolvida.
          for (const id of linked) {
            handled.add(id);
            results.push({ entryId: id, candidate: null });
          }
        }
      }
      for (const entry of entries) {
        if (handled.has(entry.id)) {
          continue;
        }
        const candidates = await deps.search(entry.title);
        results.push({
          entryId: entry.id,
          candidate: pickSuggestion(entry.title, entry.year, candidates),
        });
      }
    });
    await deps.recordHealth(true, null).catch(() => undefined);
  } catch (error) {
    if (!(error instanceof SourceUnavailable)) {
      throw error;
    }
    failure = error;
  }
  // O que já foi resolvido fica gravado mesmo se a fonte cair no meio do lote (retomada).
  if (results.length > 0) {
    await deps.record(accountId, results);
  }
  const processed = results.length;
  const remaining = Math.max(total - processed, 0);
  if (failure) {
    return { status: 'unavailable', reason: failure.reason, processed, remaining };
  }
  return { status: 'ok', action: 'run', processed, remaining };
}

async function acceptEntry(
  deps: LinkDeps,
  entryId: string,
  igdbId: string,
): Promise<'accepted' | 'skipped'> {
  const gameId = await guarded(deps, () => deps.ensureGame(igdbId));
  if (!gameId) {
    // O IGDB não tem mais esse id: a sugestão sai da fila em vez de travar o lote.
    await deps.reject(entryId);
    return 'skipped';
  }
  await deps.resolveLink(entryId, gameId);
  return 'accepted';
}

export async function handleLink(deps: LinkDeps, body: unknown): Promise<LinkResponse> {
  const parsed = linkRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw new CatalogRequestError('invalid_request');
  }
  const request = parsed.data;
  if (!deps.configured) {
    return { status: 'unavailable', reason: 'unconfigured', processed: 0, remaining: 0 };
  }
  if (!(await deps.allow())) {
    throw new CatalogRequestError('rate_limited');
  }

  if (request.action === 'run') {
    return runBatch(deps, request.accountId);
  }

  if (request.action === 'suggest') {
    const results: { key: string; candidate: IgdbSuggestion | null }[] = [];
    try {
      await guarded(deps, async () => {
        for (const item of request.items) {
          const candidates = await deps.search(item.title);
          results.push({
            key: item.key,
            candidate: pickSuggestion(item.title, item.year ?? null, candidates),
          });
        }
      });
    } catch (error) {
      if (error instanceof SourceUnavailable) {
        return {
          status: 'unavailable',
          reason: error.reason,
          processed: results.length,
          remaining: request.items.length - results.length,
        };
      }
      throw error;
    }
    return { status: 'ok', action: 'suggest', results };
  }

  if (request.action === 'accept') {
    const entry = await deps.entryCandidate(request.entryId);
    if (!entry) {
      throw new CatalogRequestError('not_found');
    }
    try {
      const gameId = await guarded(deps, () => deps.ensureGame(entry.igdbId));
      if (!gameId) {
        return { status: 'not_in_igdb' };
      }
      await deps.resolveLink(request.entryId, gameId);
      return { status: 'ok', action: 'accept', gameId };
    } catch (error) {
      if (error instanceof SourceUnavailable) {
        return { status: 'unavailable', reason: error.reason, processed: 0, remaining: 1 };
      }
      throw error;
    }
  }

  // accept_high: alta confiança (título normalizado idêntico e ano igual), em lotes pequenos.
  const batch = await deps.highConfidence(request.accountId, ACCEPT_BATCH_SIZE);
  let accepted = 0;
  let skipped = 0;
  try {
    for (const item of batch.items) {
      if ((await acceptEntry(deps, item.entryId, item.igdbId)) === 'accepted') {
        accepted += 1;
      } else {
        skipped += 1;
      }
    }
  } catch (error) {
    if (error instanceof SourceUnavailable) {
      return {
        status: 'unavailable',
        reason: error.reason,
        processed: accepted,
        remaining: Math.max(batch.total - accepted - skipped, 0),
      };
    }
    throw error;
  }
  return {
    status: 'ok',
    action: 'accept_high',
    accepted,
    remaining: Math.max(batch.total - accepted - skipped, 0),
  };
}
