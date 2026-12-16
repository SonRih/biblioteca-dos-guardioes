/**
 * Fiação da busca em lote no IGDB (ADR-065). As leituras e RPCs do dono rodam com o JWT do
 * usuário (auth.uid() vem do token); só o catálogo e a saúde da conexão usam a service role.
 */
import { catalogDeps, igdbRawClient, metadataSource } from '../catalog-runtime.ts';
import { importCatalogGame } from '../catalog/import.ts';
import { CatalogRequestError } from '../catalog/search.ts';
import { SourceUnavailable } from '../catalog/types.ts';
import type { Json } from '../database.types.ts';
import { igdbIdsForStore } from '../igdb/external-games.ts';
import { importDeps } from '../catalog-runtime.ts';
import { userClient } from '../steam/runtime.ts';
import type { AdminClient } from '../supabase.ts';
import type { LinkDeps, QueueEntry, RefStore } from './link.ts';

/** Cota por usuário: 100 chamadas (de até 15 jogos) a cada 10 minutos. */
const QUOTA = { limit: 100, windowSeconds: 600 };

export function linkDeps(admin: AdminClient, token: string, userId: string): LinkDeps {
  const user = userClient(token);
  const base = catalogDeps(admin);
  const client = igdbRawClient(admin);
  const source = metadataSource(admin);
  // A cota desta função já foi cobrada na chamada; a importação de cada jogo não cobra de novo.
  const importing = { ...importDeps(admin), allow: () => Promise.resolve(true) };

  return {
    configured: source !== null,
    async allow() {
      const { data, error } = await admin.rpc('consume_catalog_quota', {
        p_user_id: userId,
        p_action: 'link',
        p_limit: QUOTA.limit,
        p_window_seconds: QUOTA.windowSeconds,
      });
      if (error) {
        throw new Error('falha ao conferir a cota');
      }
      return data;
    },
    async queue(accountId, limit) {
      const todo = () =>
        user
          .from('external_library_entries')
          .select('id, title, release_year, ref_source, ref_id', { count: 'exact' })
          .eq('integration_account_id', accountId)
          .eq('state', 'PENDING')
          .eq('match_status', 'NONE')
          .is('igdb_checked_at', null)
          .order('title')
          .order('id');
      const { data, count, error } = await todo().limit(limit);
      if (error) {
        throw new Error('falha ao ler a fila');
      }
      const entries: QueueEntry[] = data.map((row) => ({
        id: row.id,
        title: row.title,
        year: row.release_year,
        refSource: row.ref_source === 'STEAM' || row.ref_source === 'GOG' ? row.ref_source : null,
        refId: row.ref_id,
      }));
      return { entries, total: count ?? entries.length };
    },
    async bridge(store, refIds) {
      if (!client) {
        throw new SourceUnavailable('unconfigured', 'no_credentials');
      }
      return igdbIdsForStore(client, store, refIds);
    },
    async ensureGame(igdbId) {
      try {
        const result = await importCatalogGame(importing, userId, {
          source: 'IGDB',
          externalId: igdbId,
        });
        if (result.status === 'unavailable') {
          throw new SourceUnavailable(result.reason, 'import_unavailable');
        }
        return result.gameId;
      } catch (error) {
        if (error instanceof CatalogRequestError && error.code === 'not_found') {
          return null;
        }
        throw error;
      }
    },
    async linkRefs(store: RefStore, pairs) {
      const { error } = await admin.rpc('catalog_link_external_refs', {
        p_source: store,
        p_pairs: pairs.map((pair) => ({
          game_id: pair.gameId,
          external_id: pair.externalId,
        })) as unknown as Json,
      });
      if (error) {
        throw new Error('falha ao ligar as referências');
      }
    },
    async search(title) {
      if (!source) {
        throw new SourceUnavailable('unconfigured', 'no_credentials');
      }
      return source.search(title);
    },
    async record(accountId, results) {
      const { error } = await user.rpc('import_link_record', {
        p_account_id: accountId,
        p_results: results.map((result) => ({
          entry_id: result.entryId,
          candidate: result.candidate
            ? {
                id: result.candidate.id,
                title: result.candidate.title,
                year: result.candidate.year,
                cover_url: result.candidate.coverUrl,
              }
            : null,
        })) as unknown as Json,
      });
      if (error) {
        throw new Error('falha ao gravar o lote');
      }
    },
    async highConfidence(accountId, limit) {
      const { data, error } = await user.rpc('import_high_confidence', {
        p_account_id: accountId,
        p_limit: limit,
      });
      if (error) {
        // Conta que não é do usuário (ou não existe): mesmo erro de "não encontrado".
        if (error.code === 'P0002') {
          throw new CatalogRequestError('not_found');
        }
        throw new Error('falha ao ler as sugestões');
      }
      const value = data as { total: number; items: { entry_id: string; igdb_id: string }[] };
      return {
        total: value.total,
        items: value.items.map((item) => ({ entryId: item.entry_id, igdbId: item.igdb_id })),
      };
    },
    async entryCandidate(entryId) {
      const { data, error } = await user
        .from('external_library_entries')
        .select('igdb_candidate, match_status, state')
        .eq('id', entryId)
        .maybeSingle();
      if (error) {
        throw new Error('falha ao ler a entrada');
      }
      const candidate = data?.igdb_candidate as { id?: unknown } | null | undefined;
      if (
        data?.state !== 'PENDING' ||
        data.match_status !== 'SUGGESTED' ||
        typeof candidate?.id !== 'string'
      ) {
        return null;
      }
      return { igdbId: candidate.id };
    },
    async resolveLink(entryId, gameId) {
      const { error } = await user.rpc('import_resolve_entry', {
        p_entry_id: entryId,
        p_action: 'link',
        p_game_id: gameId,
      });
      if (error) {
        throw new Error('falha ao ligar a entrada');
      }
    },
    async reject(entryId) {
      await user.rpc('import_igdb_reject', { p_entry_id: entryId });
    },
    recordHealth: (ok, code) => base.recordHealth(ok, code),
    log: (event, fields) => {
      base.log(event, fields);
    },
  };
}
