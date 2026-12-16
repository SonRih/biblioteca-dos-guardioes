import { beforeAll, describe, expect, it } from 'vitest';

import { admin, callFunction, createUser, type TestUser } from './helpers.ts';

/**
 * import-link contra o Supabase local e o IGDB simulado (fake-igdb.ts): as funções apontam
 * para ele por IGDB_API_URL (supabase/.env no CI). Nada aqui fala com o IGDB real.
 */

interface Entry {
  id: string;
  title: string;
  store: string;
  release_year?: number;
  ref_source?: 'STEAM' | 'GOG';
  ref_id?: string;
}

async function account(user: TestUser, entries: Entry[]): Promise<string> {
  const created = await user.client.rpc('integration_upsert_account', {
    p_source: 'PLAYNITE',
    p_external_account_id: 'playnite',
    p_display_name: 'Playnite',
  });
  if (created.error) {
    throw new Error('falha ao criar a conta');
  }
  const staged = await user.client.rpc('import_stage_entries', {
    p_account_id: created.data.id,
    p_entries: entries.map((entry) => ({ ...entry, playtime_seconds: '0' })),
  });
  if (staged.error) {
    throw new Error('falha ao enviar o lote');
  }
  return created.data.id;
}

async function runAll(user: TestUser, accountId: string) {
  let last: Record<string, unknown> = {};
  for (let guard = 0; guard < 20; guard += 1) {
    last = (
      await callFunction('import-link', { token: user.token, body: { action: 'run', accountId } })
    ).body;
    if (last.status !== 'ok' || last.remaining === 0) {
      break;
    }
  }
  return last;
}

async function rows(user: TestUser, accountId: string) {
  const result = await user.client
    .from('external_library_entries')
    .select(
      'external_game_id, match_status, matched_game_id, candidate_game_id, igdb_candidate, igdb_checked_at',
    )
    .eq('integration_account_id', accountId)
    .order('external_game_id');
  return new Map((result.data ?? []).map((row) => [row.external_game_id, row]));
}

/** Jogos sintéticos do IGDB simulado, novos a cada execução (o catálogo local é reaproveitado entre execuções). */
const BASE = 900_000_000 + Math.floor(Math.random() * 99_000_000);
/** Variante do jogo fictício do IGDB simulado ("<nome> <n>", com appid e id do GOG próprios). */
const VARIANT = 1 + Math.floor(Math.random() * 998);
const PAD = String(VARIANT).padStart(3, '0');
const synthetic = (n: number) => `Teste E2E ${String(BASE + n)}`;

describe('import-link', () => {
  let a: TestUser;
  let b: TestUser;
  let accountA: string;

  beforeAll(async () => {
    a = await createUser('ila');
    b = await createUser('ilb');
    accountA = await account(a, [
      // appid da Steam que o IGDB simulado conhece (jogo fictício "Vale das Lanternas Oeste").
      {
        id: 'steam1',
        title: `Vale das Lanternas Oeste ${String(VARIANT)}`,
        store: 'steam',
        ref_source: 'STEAM',
        ref_id: `200007${PAD}`,
        release_year: 2016,
      },
      // GOG com id conhecido.
      {
        id: 'gog1',
        title: `Ecos do Sal Oeste ${String(VARIANT)}`,
        store: 'gog',
        ref_source: 'GOG',
        ref_id: `3000000003${PAD}`,
        release_year: 2015,
      },
      // Sem id de loja: título + ano (jogo sintético do IGDB simulado, lançado em 2024).
      { id: 'epic1', title: synthetic(1), store: 'epic', release_year: 2024 },
      // Ano diferente do IGDB: sugestão, mas não de alta confiança.
      { id: 'epic2', title: synthetic(2), store: 'epic', release_year: 2019 },
      { id: 'none1', title: 'Jogo Que Nenhuma Fonte Conhece', store: 'epic', release_year: 2020 },
    ]);
  });

  it('sem token, recusa; pedido inválido, 400', async () => {
    expect((await callFunction('import-link', { body: { action: 'run' } })).status).toBe(401);
    expect(
      await callFunction('import-link', {
        token: a.token,
        body: { action: 'run', accountId: 'x' },
      }),
    ).toEqual({ status: 400, body: { error: 'invalid_request' } });
  });

  it('liga por id exato, sugere por título + ano e deixa o resto sem par', async () => {
    const result = await runAll(a, accountA);
    expect(result).toMatchObject({ status: 'ok', remaining: 0 });
    const map = await rows(a, accountA);

    expect(map.get('steam1')?.match_status).toBe('EXACT');
    expect(map.get('gog1')?.match_status).toBe('EXACT');
    const catalog = await admin()
      .from('games')
      .select('title, cover_url')
      .eq('id', map.get('steam1')?.matched_game_id ?? '')
      .single();
    expect(catalog.data?.title).toBe(`Vale das Lanternas Oeste ${String(VARIANT)}`);
    expect(catalog.data?.cover_url).toContain('https://images.igdb.com/');
    const refs = await admin()
      .from('game_external_refs')
      .select('source')
      .eq('game_id', map.get('steam1')?.matched_game_id ?? '');
    expect((refs.data ?? []).map((row) => row.source).sort()).toEqual(['IGDB', 'STEAM']);

    // Sugestão: o jogo ainda não é do catálogo e não foi ligado sozinho.
    for (const key of ['epic1', 'epic2']) {
      expect(map.get(key)?.match_status).toBe('SUGGESTED');
      expect(map.get(key)?.matched_game_id).toBeNull();
      expect(map.get(key)?.candidate_game_id).toBeNull();
      expect(map.get(key)?.igdb_candidate).toMatchObject({ year: 2024 });
    }
    expect(map.get('none1')?.match_status).toBe('NONE');
    expect(map.get('none1')?.igdb_checked_at).not.toBeNull();
    const created = await admin().from('games').select('id').eq('title', synthetic(1));
    expect(created.data).toHaveLength(0);
  });

  it('rodar de novo é idempotente: nada novo no catálogo', async () => {
    const before = await admin().from('games').select('id', { count: 'exact', head: true });
    const again = await runAll(a, accountA);
    expect(again).toMatchObject({ status: 'ok', processed: 0, remaining: 0 });
    const after = await admin().from('games').select('id', { count: 'exact', head: true });
    expect(after.count).toBe(before.count);
  });

  it('alta confiança: só título idêntico e ano igual; aceitar importa o jogo e liga', async () => {
    const summary = await a.client.rpc('import_summary', { p_account_id: accountA });
    expect(summary.data).toMatchObject({ high_confidence: 1, igdb_pending: 0 });

    const accepted = await callFunction('import-link', {
      token: a.token,
      body: { action: 'accept_high', accountId: accountA },
    });
    expect(accepted.body).toEqual({
      status: 'ok',
      action: 'accept_high',
      accepted: 1,
      remaining: 0,
    });
    const map = await rows(a, accountA);
    expect(map.get('epic1')?.match_status).toBe('CONFIRMED');
    const game = await admin()
      .from('games')
      .select('id, title, cover_url')
      .eq('id', map.get('epic1')?.matched_game_id ?? '')
      .single();
    expect(game.data?.title).toBe(synthetic(1));
    expect(game.data?.cover_url).not.toBeNull();
    // A de ano diferente continua esperando a decisão do dono.
    expect(map.get('epic2')?.match_status).toBe('SUGGESTED');

    const again = await callFunction('import-link', {
      token: a.token,
      body: { action: 'accept_high', accountId: accountA },
    });
    expect(again.body).toEqual({ status: 'ok', action: 'accept_high', accepted: 0, remaining: 0 });
    const copies = await admin().from('games').select('id').eq('title', synthetic(1));
    expect(copies.data).toHaveLength(1);
  });

  it('aceitar uma a uma e dispensar ("não é")', async () => {
    const entry = await a.client
      .from('external_library_entries')
      .select('id')
      .eq('external_game_id', 'epic2')
      .single();
    const accepted = await callFunction('import-link', {
      token: a.token,
      body: { action: 'accept', entryId: entry.data?.id },
    });
    expect(accepted.body).toMatchObject({ status: 'ok', action: 'accept' });
    expect((await rows(a, accountA)).get('epic2')?.match_status).toBe('CONFIRMED');
    // Sem sugestão para aceitar de novo.
    const second = await callFunction('import-link', {
      token: a.token,
      body: { action: 'accept', entryId: entry.data?.id },
    });
    expect(second.status).toBe(404);
  });

  it('outro usuário não executa, lê nem aceita na conta alheia', async () => {
    const run = await callFunction('import-link', {
      token: b.token,
      body: { action: 'run', accountId: accountA },
    });
    expect(run.body).toMatchObject({ status: 'ok', processed: 0, remaining: 0 });
    const entry = await a.client
      .from('external_library_entries')
      .select('id')
      .eq('external_game_id', 'none1')
      .single();
    const accept = await callFunction('import-link', {
      token: b.token,
      body: { action: 'accept', entryId: entry.data?.id },
    });
    expect(accept.status).toBe(404);
    expect((await b.client.from('external_library_entries').select('id')).data).toHaveLength(0);
    const high = await callFunction('import-link', {
      token: b.token,
      body: { action: 'accept_high', accountId: accountA },
    });
    expect(high.status).toBe(404);
  });

  it('IGDB instável no meio do lote: o que já foi ligado fica, e a retomada continua', async () => {
    const user = await createUser('ilf');
    const id = await account(user, [
      { id: 'ok1', title: synthetic(4), store: 'epic', release_year: 2024 },
      { id: 'down', title: 'Teste Z falha', store: 'epic', release_year: 2024 },
    ]);
    const first = await callFunction('import-link', {
      token: user.token,
      body: { action: 'run', accountId: id },
    });
    expect(first.body).toEqual({
      status: 'unavailable',
      reason: 'unstable',
      processed: 1,
      remaining: 1,
    });
    const map = await rows(user, id);
    expect(map.get('ok1')?.match_status).toBe('SUGGESTED');
    expect(map.get('down')?.igdb_checked_at).toBeNull();

    // O IGDB continua fora para essa linha; a fila segue com uma só pendente (sem perder o resto).
    const retry = await callFunction('import-link', {
      token: user.token,
      body: { action: 'run', accountId: id },
    });
    expect(retry.body).toEqual({
      status: 'unavailable',
      reason: 'unstable',
      processed: 0,
      remaining: 1,
    });
    expect((await rows(user, id)).get('ok1')?.match_status).toBe('SUGGESTED');
  });

  it('suggest: um candidato por item, sem gravar nada', async () => {
    const before = await admin().from('games').select('id', { count: 'exact', head: true });
    const response = await callFunction('import-link', {
      token: a.token,
      body: {
        action: 'suggest',
        items: [
          { key: 'k1', title: synthetic(5), year: 2024 },
          { key: 'k2', title: 'Titulo Que Ninguem Conhece' },
        ],
      },
    });
    expect(response.body).toMatchObject({
      status: 'ok',
      action: 'suggest',
      results: [
        { key: 'k1', candidate: { id: String(BASE + 5), year: 2024 } },
        { key: 'k2', candidate: null },
      ],
    });
    const after = await admin().from('games').select('id', { count: 'exact', head: true });
    expect(after.count).toBe(before.count);
  });

  it('limite por usuário: a chamada 101 em 10 minutos é recusada', async () => {
    const user = await createUser('ilq');
    const id = await account(user, [{ id: 'q1', title: synthetic(6), store: 'epic' }]);
    let last = { status: 0, body: {} as Record<string, unknown> };
    for (let index = 0; index < 101; index += 1) {
      last = await callFunction('import-link', {
        token: user.token,
        body: { action: 'run', accountId: id },
      });
    }
    expect(last).toEqual({ status: 429, body: { error: 'rate_limited' } });
  });
});
