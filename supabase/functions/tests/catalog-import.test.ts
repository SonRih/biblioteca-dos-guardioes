import { randomUUID } from 'node:crypto';

import { beforeAll, describe, expect, it } from 'vitest';

import { FAKE_IGDB_PORT } from './fake-igdb.ts';
import { admin, callFunction, createUser, type TestUser } from './helpers.ts';

/**
 * catalog-import e connections-health contra o Supabase local e o IGDB
 * simulado (fake-igdb.ts). Repetível: importar de novo reaproveita o jogo.
 */

beforeAll(async () => {
  const health = await fetch(`http://127.0.0.1:${String(FAKE_IGDB_PORT)}/health`).catch(() => null);
  if (!health?.ok) {
    throw new Error('IGDB simulado fora do ar: node supabase/functions/tests/fake-igdb.ts');
  }
});

const userGameId = () => `01920000-0000-7000-8000-${randomUUID().slice(-12)}`;

describe('catalog-import', () => {
  let a: TestUser;

  beforeAll(async () => {
    a = await createUser('impa');
  });

  it('sem token, recusa', async () => {
    const response = await callFunction('catalog-import', {
      body: { source: 'IGDB', externalId: '2003' },
    });
    expect(response.status).toBe(401);
  });

  it('pedido inválido: 400', async () => {
    const response = await callFunction('catalog-import', {
      token: a.token,
      body: { source: 'IGDB', externalId: '2003; drop' },
    });
    expect(response).toEqual({ status: 400, body: { error: 'invalid_request' } });
  });

  it('cria o jogo no catálogo com referência, gêneros, plataformas, data e capa', async () => {
    const response = await callFunction('catalog-import', {
      token: a.token,
      body: { source: 'IGDB', externalId: '2003' },
    });
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    const gameId = String(response.body.gameId);

    const service = admin();
    const game = await service
      .from('games')
      .select(
        'owner_user_id, title, first_release_on, first_release_precision, cover_url, banner_url, refs:game_external_refs(source, external_id), genres:game_genres(is_primary), platforms:game_platforms(platform_id)',
      )
      .eq('id', gameId)
      .single();
    expect(game.data).toMatchObject({
      owner_user_id: null,
      title: 'Batman: Arkham Origins',
      first_release_on: '2013-10-24',
      first_release_precision: 'DAY',
      refs: [{ source: 'IGDB', external_id: '2003' }],
    });
    expect(game.data?.cover_url).toMatch(
      /^https:\/\/images\.igdb\.com\/igdb\/image\/upload\/t_cover_big_2x\//,
    );
    expect(game.data?.banner_url).toMatch(/\/t_1080p\//);
    expect(game.data?.genres.filter((genre) => genre.is_primary)).toHaveLength(1);
    expect(game.data?.platforms.length).toBeGreaterThan(0);
  });

  it('importar o mesmo jogo duas vezes (até ao mesmo tempo) não duplica', async () => {
    const [first, second] = await Promise.all([
      callFunction('catalog-import', {
        token: a.token,
        body: { source: 'IGDB', externalId: '8187' },
      }),
      callFunction('catalog-import', {
        token: a.token,
        body: { source: 'IGDB', externalId: '8187' },
      }),
    ]);
    expect(first.body.gameId).toBeDefined();
    expect(first.body.gameId).toBe(second.body.gameId);
    const refs = await admin()
      .from('game_external_refs')
      .select('game_id')
      .eq('source', 'IGDB')
      .eq('external_id', '8187');
    expect(refs.data).toHaveLength(1);
  });

  it('remake importado depois do original fica ligado a ele', async () => {
    const original = await callFunction('catalog-import', {
      token: a.token,
      body: { source: 'IGDB', externalId: '974' },
    });
    const remake = await callFunction('catalog-import', {
      token: a.token,
      body: { source: 'IGDB', externalId: '132181' },
    });
    const relation = await admin()
      .from('game_relations')
      .select('relation_type')
      .eq('from_game_id', String(remake.body.gameId))
      .eq('to_game_id', String(original.body.gameId));
    expect(relation.data).toEqual([{ relation_type: 'REMAKE_OF' }]);
  });

  it('depois de importar, adicionar à biblioteca é o fluxo normal (pelo usuário)', async () => {
    const imported = await callFunction('catalog-import', {
      token: a.token,
      body: { source: 'IGDB', externalId: '2003' },
    });
    const added = await a.client.rpc('add_to_library', {
      p_user_game_id: userGameId(),
      p_game_id: String(imported.body.gameId),
      p_status: 'BACKLOG',
      p_tracking_mode: 'STORY',
    });
    expect(added.error).toBeNull();

    const again = await callFunction('catalog-import', {
      token: a.token,
      body: { source: 'IGDB', externalId: '2003' },
    });
    expect(again.body).toMatchObject({ status: 'ok', userGameId: added.data?.id });
  });

  it('id que o IGDB não tem: 404', async () => {
    const response = await callFunction('catalog-import', {
      token: a.token,
      body: { source: 'IGDB', externalId: '88888888' },
    });
    expect(response).toEqual({ status: 404, body: { error: 'not_found' } });
  });

  it('o usuário não escreve no catálogo por fora da função', async () => {
    const game = await a.client.from('games').insert({ title: 'Catálogo pirata' }).select('id');
    expect(game.error).not.toBeNull();
    const ref = await a.client.from('game_external_refs').insert({
      game_id: '01920000-0000-7000-8000-000000000001',
      source: 'IGDB',
      external_id: '1',
    });
    expect(ref.error).not.toBeNull();
    const rpc = await a.client.rpc('catalog_import_game', {
      p_source: 'IGDB',
      p_external_id: '77',
      p_title: 'Pirata',
      p_first_release_precision: 'UNKNOWN',
      p_genre_ids: [],
      p_platform_ids: [],
      p_relations: [],
    });
    expect(rpc.error?.code).toBe('42501');
  });
});

describe('connections-health', () => {
  it('sem token, recusa', async () => {
    expect((await callFunction('connections-health')).status).toBe(401);
  });

  it('só o estado, sem detalhes técnicos', async () => {
    const user = await createUser('saude');
    const response = await callFunction('connections-health', { token: user.token });
    expect(response.status).toBe(200);
    const connections = response.body.connections as { source: string; status: string }[];
    expect(connections.map((item) => item.source)).toEqual(['IGDB', 'STEAM']);
    for (const connection of connections) {
      expect(Object.keys(connection).sort()).toEqual(['source', 'status']);
      expect(['available', 'unstable']).toContain(connection.status);
    }
  });
});
