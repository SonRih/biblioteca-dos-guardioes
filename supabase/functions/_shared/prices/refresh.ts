/**
 * Atualização de preços sob demanda (ADR-069). Lê a fila DO USUÁRIO (jogos da wishlist e da
 * biblioteca dele, no máximo 1x por dia por jogo), consulta a Steam e o ITAD e grava no catálogo
 * (global) pela service role. Falhas transitórias não marcam o jogo como consultado: a retomada
 * pega o resto numa próxima chamada.
 */
import type { Companies } from './igdb-companies.ts';
import type { FranchiseData } from './igdb-franchises.ts';
import { type ItadOverview, type ItadPort } from './itad.ts';
import { StoreError, type SteamAppInfo, type SteamStorePort } from './steam-store.ts';

export type RefreshScope = 'wishlist' | 'library' | 'all';

export interface Target {
  game_id: string;
  title: string;
  steam_appid: string | null;
  itad_game_id: string | null;
  need_steam: boolean;
  need_itad: boolean;
  igdb_id: string | null;
  need_companies: boolean;
  /** Franquia ainda não consultada no IGDB (ADR-088). */
  need_franchise?: boolean;
}

export interface TargetBatch {
  items: Target[];
  remaining: number;
}

export type RefreshItem = Record<string, unknown>;

export interface RefreshDeps {
  steam: SteamStorePort | null;
  itad: ItadPort | null;
  country: string;
  allow(): Promise<boolean>;
  targets(scope: RefreshScope, force: boolean, limit: number): Promise<TargetBatch>;
  apply(items: RefreshItem[]): Promise<void>;
  companies?(igdbIds: string[]): Promise<Map<string, Companies>>;
  franchises?(igdbIds: string[]): Promise<Map<string, FranchiseData | null>>;
  recordHealth(source: 'STEAM_STORE' | 'ITAD', ok: boolean, code?: string): Promise<void>;
}

export type RefreshFailure = 'rate_limited' | 'not_configured';

export class RefreshError extends Error {
  readonly code: RefreshFailure;
  constructor(code: RefreshFailure) {
    super(code);
    this.name = 'RefreshError';
    this.code = code;
  }
}

export interface RefreshResult {
  /** Jogos gravados nesta chamada. */
  updated: number;
  /** Jogos que ainda faltam (a tela chama de novo até zerar). */
  remaining: number;
  /** Alguma fonte pediu para esperar; o que deu para gravar foi gravado. */
  limited: boolean;
}

const BATCH = 20;

function steamPart(info: SteamAppInfo, appid: string) {
  return {
    status: info.status,
    app_type: info.appType,
    is_free: info.isFree,
    currency: info.currency,
    amount: info.amount,
    regular: info.regular,
    discount: info.discount,
    developers: info.developers,
    publishers: info.publishers,
    windows: info.windows,
    mac: info.mac,
    linux: info.linux,
    url: `https://store.steampowered.com/app/${appid}`,
  };
}

function itadPart(id: string, slug: string | null, overview: ItadOverview | undefined) {
  const url = slug ? `https://isthereanydeal.com/game/${slug}/info/` : null;
  const current = overview?.current ?? null;
  const low = overview?.low ?? null;
  return {
    status: current || low ? 'OK' : 'NO_PRICE',
    itad_game_id: id,
    itad_url: url,
    current: current
      ? {
          store: current.store,
          amount: current.amount,
          regular: current.regular,
          cut: current.cut,
          currency: current.currency,
          url: current.url,
        }
      : null,
    low: low
      ? { amount: low.amount, currency: low.currency, store_name: low.storeName, on: low.on }
      : null,
  };
}

export async function refreshPrices(
  deps: RefreshDeps,
  scope: RefreshScope,
  force: boolean,
): Promise<RefreshResult> {
  if (!deps.steam && !deps.itad) {
    throw new RefreshError('not_configured');
  }
  if (!(await deps.allow())) {
    throw new RefreshError('rate_limited');
  }
  const batch = await deps.targets(scope, force, BATCH);
  if (batch.items.length === 0) {
    return { updated: 0, remaining: 0, limited: false };
  }
  let limited = false;
  const out = new Map<string, RefreshItem>();
  const entry = (gameId: string) => {
    let item = out.get(gameId);
    if (!item) {
      item = { game_id: gameId };
      out.set(gameId, item);
    }
    return item;
  };

  // Steam: uma app por requisição, em sequência (o cliente respeita o intervalo mínimo).
  const steam = deps.steam;
  if (steam) {
    for (const target of batch.items) {
      if (!target.need_steam || !target.steam_appid || limited) {
        continue;
      }
      try {
        const info = await steam.appDetails(target.steam_appid);
        entry(target.game_id).steam = steamPart(info, target.steam_appid);
        await deps.recordHealth('STEAM_STORE', true);
      } catch (error) {
        if (!(error instanceof StoreError)) {
          throw error;
        }
        await deps.recordHealth('STEAM_STORE', false, error.code);
        if (error.code === 'rate_limited') {
          limited = true;
        }
      }
    }
  }

  // ITAD: resolve o id (appid da Steam ou título) e lê o resumo de todos de uma vez.
  const itad = deps.itad;
  if (itad) {
    const ids = new Map<string, { gameId: string; slug: string | null }>();
    for (const target of batch.items) {
      if (!target.need_itad) {
        continue;
      }
      try {
        let id = target.itad_game_id;
        let slug: string | null = null;
        if (!id) {
          const found =
            (target.steam_appid ? await itad.lookup({ appid: target.steam_appid }) : null) ??
            (await itad.lookup({ title: target.title }));
          if (!found) {
            entry(target.game_id).itad = { status: 'NOT_FOUND' };
            continue;
          }
          id = found.id;
          slug = found.slug;
        }
        ids.set(id, { gameId: target.game_id, slug });
      } catch (error) {
        if (!(error instanceof StoreError)) {
          throw error;
        }
        await deps.recordHealth('ITAD', false, error.code);
        if (error.code === 'rate_limited') {
          limited = true;
          break;
        }
      }
    }
    if (ids.size > 0 && !limited) {
      try {
        const overview = await itad.overview([...ids.keys()], deps.country);
        await deps.recordHealth('ITAD', true);
        for (const [id, info] of ids) {
          entry(info.gameId).itad = itadPart(id, info.slug, overview.get(id));
        }
      } catch (error) {
        if (!(error instanceof StoreError)) {
          throw error;
        }
        await deps.recordHealth('ITAD', false, error.code);
        if (error.code === 'rate_limited') {
          limited = true;
        }
      }
    }
  }

  // Empresas do IGDB (complemento): só para quem ainda não tem e só se a Steam não deu.
  if (deps.companies) {
    const wanted = batch.items.filter((target) => {
      const steamPartOf = out.get(target.game_id)?.steam as { developers?: string[] } | undefined;
      return target.need_companies && target.igdb_id && !(steamPartOf?.developers?.length ?? 0);
    });
    if (wanted.length > 0) {
      try {
        const found = await deps.companies(
          wanted.flatMap((target) => (target.igdb_id ? [target.igdb_id] : [])),
        );
        for (const target of wanted) {
          const companies = target.igdb_id ? found.get(target.igdb_id) : undefined;
          if (companies && (companies.developers.length > 0 || companies.publishers.length > 0)) {
            entry(target.game_id).companies = companies;
          }
        }
      } catch {
        // O IGDB é opcional (ADR-017): sem ele, a desenvolvedora fica em branco.
      }
    }
  }

  // Franquias do IGDB (ADR-088): consulta uma vez; "sem franquia" também fica gravado.
  if (deps.franchises && !limited) {
    const wanted = batch.items.filter((target) => target.need_franchise && target.igdb_id);
    if (wanted.length > 0) {
      try {
        const found = await deps.franchises(
          wanted.flatMap((target) => (target.igdb_id ? [target.igdb_id] : [])),
        );
        for (const target of wanted) {
          if (target.igdb_id && found.has(target.igdb_id)) {
            entry(target.game_id).franchise = found.get(target.igdb_id) ?? null;
          }
        }
      } catch {
        // O IGDB é opcional (ADR-017): sem ele, a franquia fica para outro dia.
      }
    }
  }

  const items = [...out.values()].filter(
    (item) =>
      item.steam !== undefined ||
      item.itad !== undefined ||
      item.companies !== undefined ||
      item.franchise !== undefined,
  );
  if (items.length > 0) {
    await deps.apply(items);
  }
  const written = new Set(items.map((item) => item.game_id as string));
  return {
    updated: written.size,
    remaining: Math.max(batch.remaining - written.size, 0),
    limited,
  };
}
