import { beforeAll, describe, expect, it } from 'vitest';

import { FAKE_IGDB_PORT, FAKE_IGDB_TOKEN } from './fake-igdb.ts';
import { admin, callFunction, createUser, type TestUser } from './helpers.ts';

/**
 * catalog-search contra o Supabase local e o IGDB simulado (fake-igdb.ts):
 * as Edge Functions apontam para ele por IGDB_API_URL/IGDB_TOKEN_URL.
 */

interface Candidate {
  externalId: string;
  title: string;
  kind: string;
  coverUrl: string | null;
  platforms: string[];
  catalogGameId: string | null;
  userGameId: string | null;
  children: Candidate[];
}

/** Jogo de catálogo com a referência do IGDB (reaproveita o de execuções anteriores). */
async function catalogGame(externalId: string, title: string): Promise<string> {
  const service = admin();
  const existing = await service
    .from('game_external_refs')
    .select('game_id')
    .eq('source', 'IGDB')
    .eq('external_id', externalId)
    .maybeSingle();
  if (existing.data) {
    return existing.data.game_id;
  }
  const game = await service.from('games').insert({ title }).select('id').single();
  if (game.error) {
    throw new Error('falha ao criar o jogo de catálogo');
  }
  const ref = await service
    .from('game_external_refs')
    .insert({ game_id: game.data.id, source: 'IGDB', external_id: externalId });
  if (ref.error) {
    throw new Error('falha ao criar a referência externa');
  }
  return game.data.id;
}

beforeAll(async () => {
  const health = await fetch(`http://127.0.0.1:${String(FAKE_IGDB_PORT)}/health`).catch(() => null);
  if (!health?.ok) {
    throw new Error('IGDB simulado fora do ar: node supabase/functions/tests/fake-igdb.ts');
  }
});

describe('catalog-search', () => {
  let a: TestUser;
  let b: TestUser;

  beforeAll(async () => {
    a = await createUser('busa');
    b = await createUser('busb');
  });

  it('sem token, recusa', async () => {
    const response = await callFunction('catalog-search', { body: { query: 'Resident Evil 4' } });
    expect(response.status).toBe(401);
  });

  it('pedido inválido: 400 com código estável', async () => {
    const response = await callFunction('catalog-search', { token: a.token, body: { query: 'x' } });
    expect(response).toEqual({ status: 400, body: { error: 'invalid_request' } });
  });

  it('devolve candidatos normalizados e agrupados, sem segredos', async () => {
    const response = await callFunction('catalog-search', {
      token: a.token,
      body: { query: 'Resident Evil 4' },
    });
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    const results = response.body.results as Candidate[];
    expect(results.slice(0, 3).map((result) => [result.externalId, result.kind])).toEqual([
      ['974', 'MAIN'],
      ['132181', 'REMAKE'],
      ['20065', 'REMASTER'],
    ]);
    const remake = results[1];
    expect(remake?.coverUrl).toMatch(
      /^https:\/\/images\.igdb\.com\/igdb\/image\/upload\/t_cover_small_2x\//,
    );
    // Plataformas na taxonomia própria, na ordem dela.
    expect(remake?.platforms.slice(0, 2)).toEqual(['PC (Windows)', 'Mac']);
    expect(remake?.children.map((child) => child.externalId)).toContain('284920');
    expect(JSON.stringify(response.body)).not.toContain(FAKE_IGDB_TOKEN);
  });

  it('guarda o token de app no Vault (próximas instâncias reaproveitam)', async () => {
    const { data } = await admin().rpc('integration_app_token', { p_source: 'IGDB' });
    expect(data?.[0]?.access_token).toBe(FAKE_IGDB_TOKEN);
  });

  it('marca o que já está no catálogo e só a biblioteca de quem busca', async () => {
    const gameId = await catalogGame('8187', 'Just Cause 3');
    const added = await a.client.rpc('add_to_library', {
      p_user_game_id: '01920000-0000-7000-8000-' + crypto.randomUUID().slice(-12),
      p_game_id: gameId,
      p_status: 'BACKLOG',
      p_tracking_mode: 'STORY',
    });
    if (added.error) {
      throw new Error('falha ao adicionar à biblioteca');
    }

    const forA = await callFunction('catalog-search', {
      token: a.token,
      body: { query: 'Just Cause 3' },
    });
    const forB = await callFunction('catalog-search', {
      token: b.token,
      body: { query: 'Just Cause 3' },
    });
    const first = (body: Record<string, unknown>) => (body.results as Candidate[])[0];
    expect(first(forA.body)).toMatchObject({
      externalId: '8187',
      catalogGameId: gameId,
      userGameId: added.data.id,
    });
    expect(first(forB.body)).toMatchObject({ catalogGameId: gameId, userGameId: null });
  });

  it('fonte instável: 200 com status indisponível e saúde registrada', async () => {
    const response = await callFunction('catalog-search', {
      token: a.token,
      body: { query: 'falha' },
    });
    expect(response).toEqual({
      status: 200,
      body: { status: 'unavailable', source: 'IGDB', reason: 'unstable' },
    });
    const { data } = await admin().rpc('integration_health', { p_source: 'IGDB' });
    expect(data?.[0]?.last_failure_at).not.toBeNull();
  });

  it('cota esgotada: 429', async () => {
    const service = admin();
    for (let index = 0; index < 40; index++) {
      await service.rpc('consume_catalog_quota', {
        p_user_id: b.id,
        p_action: 'search',
        p_limit: 40,
        p_window_seconds: 60,
      });
    }
    const response = await callFunction('catalog-search', {
      token: b.token,
      body: { query: 'Hades' },
    });
    expect(response).toEqual({ status: 429, body: { error: 'rate_limited' } });
  });

  it('o cliente não chama as funções internas da integração', async () => {
    const lookup = await a.client.rpc('catalog_lookup', {
      p_user_id: b.id,
      p_source: 'IGDB',
      p_external_ids: ['8187'],
    });
    const token = await a.client.rpc('integration_app_token', { p_source: 'IGDB' });
    expect(lookup.error?.code).toBe('42501');
    expect(token.error?.code).toBe('42501');
  });
});
