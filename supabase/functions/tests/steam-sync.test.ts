import { beforeAll, describe, expect, it } from 'vitest';

import {
  FAKE_STEAM_DOWN_ID,
  FAKE_STEAM_ID,
  FAKE_STEAM_KEY,
  FAKE_STEAM_LIMITED_ID,
  FAKE_STEAM_PORT,
  FAKE_STEAM_PRIVATE_ID,
} from './fake-steam.ts';
import { admin, callFunction, createUser, type TestUser } from './helpers.ts';

/**
 * steam-sync contra o Supabase local, a Steam simulada (fake-steam.ts) e o IGDB simulado:
 * as funções apontam para eles por STEAM_API_URL/IGDB_API_URL (supabase/.env no CI).
 * Nada aqui fala com a Steam real.
 */

const IGDB_HADES = '777001';

/** Jogo de catálogo com a referência do IGDB que a Steam simulada mapeia para o appid 1000001. */
async function catalogGame(): Promise<string> {
  const service = admin();
  const existing = await service
    .from('game_external_refs')
    .select('game_id')
    .eq('source', 'IGDB')
    .eq('external_id', IGDB_HADES)
    .maybeSingle();
  if (existing.data) {
    return existing.data.game_id;
  }
  const game = await service
    .from('games')
    .insert({ title: 'Hades Simulado' })
    .select('id')
    .single();
  if (game.error) {
    throw new Error('falha ao criar o jogo de catálogo');
  }
  const ref = await service
    .from('game_external_refs')
    .insert({ game_id: game.data.id, source: 'IGDB', external_id: IGDB_HADES });
  if (ref.error) {
    throw new Error('falha ao criar a referência do IGDB');
  }
  return game.data.id;
}

beforeAll(async () => {
  const health = await fetch(`http://127.0.0.1:${String(FAKE_STEAM_PORT)}/health`).catch(
    () => null,
  );
  if (!health?.ok) {
    throw new Error('Steam simulada fora do ar: node supabase/functions/tests/fake-steam.ts');
  }
});

describe('steam-sync', () => {
  let a: TestUser;
  let b: TestUser;
  let catalogId: string;

  beforeAll(async () => {
    a = await createUser('stma');
    b = await createUser('stmb');
    catalogId = await catalogGame();
  });

  it('sem token, recusa; ação inválida, 400', async () => {
    expect((await callFunction('steam-sync', { body: { action: 'sync' } })).status).toBe(401);
    expect(await callFunction('steam-sync', { token: a.token, body: { action: 'x' } })).toEqual({
      status: 400,
      body: { error: 'invalid_request' },
    });
  });

  it('perfil que não é da Steam: erro estável, nada gravado', async () => {
    const response = await callFunction('steam-sync', {
      token: a.token,
      body: { action: 'connect', profile: 'https://evil.example/id/x' },
    });
    expect(response.body).toEqual({ status: 'error', code: 'invalid_profile' });
    const accounts = await a.client.from('integration_accounts').select('id');
    expect(accounts.data).toHaveLength(0);
  });

  it('nome personalizado inexistente: profile_not_found', async () => {
    const response = await callFunction('steam-sync', {
      token: a.token,
      body: { action: 'connect', profile: 'ninguem-aqui' },
    });
    expect(response.body).toEqual({ status: 'error', code: 'profile_not_found' });
  });

  it('conecta pelo nome, lê a biblioteca, liga ao catálogo por appid exato e não cria jogos sozinho', async () => {
    const response = await callFunction('steam-sync', {
      token: a.token,
      body: { action: 'connect', profile: 'guardiao-fake' },
    });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'ok', games: 3 });
    expect(JSON.stringify(response.body)).not.toContain(FAKE_STEAM_KEY);

    const account = await a.client.from('integration_accounts').select('*').single();
    expect(account.data).toMatchObject({
      source: 'STEAM',
      external_account_id: FAKE_STEAM_ID,
      status: 'CONNECTED',
    });
    const entries = await a.client
      .from('external_library_entries')
      .select(
        'external_game_id, match_status, matched_game_id, playtime_seconds, playtime_2weeks_seconds, last_played_at',
      )
      .order('external_game_id');
    expect(entries.data).toHaveLength(3);
    expect(entries.data?.[0]).toMatchObject({
      external_game_id: '1000001',
      match_status: 'EXACT',
      matched_game_id: catalogId,
      playtime_seconds: 36000,
      playtime_2weeks_seconds: 7200,
    });
    expect(new Date(entries.data?.[0]?.last_played_at ?? '').toISOString()).toBe(
      '2023-11-14T22:13:20.000Z',
    );
    expect(entries.data?.[1]?.match_status).toBe('NONE');
    const games = await a.client.from('user_games').select('id');
    expect(games.data).toHaveLength(0);
  });

  it('sincronizar de novo é idempotente; aceitar grava o tempo da Steam, sem XP', async () => {
    const again = await callFunction('steam-sync', { token: a.token, body: { action: 'sync' } });
    expect(again.body).toMatchObject({ status: 'ok', games: 3 });
    const entries = await a.client.from('external_library_entries').select('id');
    expect(entries.data).toHaveLength(3);

    const accountId =
      (await a.client.from('integration_accounts').select('id').single()).data?.id ?? '';
    const accepted = await a.client.rpc('import_accept', {
      p_account_id: accountId,
      p_status: 'BACKLOG',
    });
    expect(accepted.error).toBeNull();
    const snapshots = await a.client.from('playtime_snapshots').select('source, total_seconds');
    expect(snapshots.data).toEqual([{ source: 'STEAM', total_seconds: 36000 }]);
    const xp = await a.client.from('xp_events').select('id');
    expect(xp.data).toHaveLength(0);
  });

  it('outro usuário não vê a conta nem os jogos', async () => {
    expect((await b.client.from('integration_accounts').select('id')).data).toHaveLength(0);
    expect((await b.client.from('external_library_entries').select('id')).data).toHaveLength(0);
    const sync = await callFunction('steam-sync', { token: b.token, body: { action: 'sync' } });
    expect(sync.body).toEqual({ status: 'error', code: 'not_connected' });
  });

  it('perfil com detalhes de jogos privados: erro claro e conta marcada com erro', async () => {
    const user = await createUser('stmp');
    const response = await callFunction('steam-sync', {
      token: user.token,
      body: { action: 'connect', profile: FAKE_STEAM_PRIVATE_ID },
    });
    expect(response.body).toEqual({ status: 'error', code: 'profile_private' });
    const account = await user.client
      .from('integration_accounts')
      .select('status, last_error_code')
      .single();
    expect(account.data).toEqual({ status: 'ERROR', last_error_code: 'profile_private' });
  });

  it('Steam instável e limitada: códigos estáveis; saúde mostra instável', async () => {
    const user = await createUser('stmu');
    const down = await callFunction('steam-sync', {
      token: user.token,
      body: { action: 'connect', profile: FAKE_STEAM_DOWN_ID },
    });
    expect(down.body).toEqual({ status: 'error', code: 'unavailable' });
    const limited = await callFunction('steam-sync', {
      token: user.token,
      body: { action: 'connect', profile: FAKE_STEAM_LIMITED_ID },
    });
    expect(limited.body).toEqual({ status: 'error', code: 'rate_limited' });
    const health = await callFunction('connections-health', { token: user.token });
    const connections = health.body.connections as { source: string; status: string }[];
    expect(connections.find((item) => item.source === 'STEAM')?.status).toBe('unstable');
  });

  it('limite por usuário: a sétima leitura em 10 minutos é recusada', async () => {
    const user = await createUser('stml');
    let last: Record<string, unknown> = {};
    for (let index = 0; index < 7; index += 1) {
      last = (
        await callFunction('steam-sync', {
          token: user.token,
          body: { action: 'connect', profile: FAKE_STEAM_ID },
        })
      ).body;
    }
    expect(last).toEqual({ status: 'error', code: 'rate_limited' });
  });
});
