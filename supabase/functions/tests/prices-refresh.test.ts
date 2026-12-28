import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { FAKE_ITAD_KEY, FAKE_STEAM_PORT } from './fake-steam.ts';
import { admin, callFunction, createUser, type TestUser } from './helpers.ts';

/**
 * prices-refresh contra o Supabase local, a loja da Steam simulada e o ITAD simulado
 * (fake-steam.ts): as funções apontam para eles por STEAM_STORE_URL/ITAD_API_URL (supabase/.env no CI).
 * Nada aqui fala com a Steam nem com o ITAD reais.
 */

const STORE = `http://127.0.0.1:${String(FAKE_STEAM_PORT)}`;

/** Jogo de catálogo com a referência da Steam (reaproveita se já existir). */
async function steamGame(appid: string, title: string): Promise<string> {
  const service = admin();
  const ref = await service
    .from('game_external_refs')
    .select('game_id')
    .eq('source', 'STEAM')
    .eq('external_id', appid)
    .maybeSingle();
  if (ref.data) {
    return ref.data.game_id;
  }
  const game = await service.from('games').insert({ title }).select('id').single();
  if (game.error) {
    throw new Error('falha ao criar o jogo de catálogo');
  }
  const link = await service
    .from('game_external_refs')
    .insert({ game_id: game.data.id, source: 'STEAM', external_id: appid });
  if (link.error) {
    throw new Error('falha ao criar a referência da Steam');
  }
  return game.data.id;
}

async function plainGame(title: string): Promise<string> {
  const game = await admin().from('games').insert({ title }).select('id').single();
  if (game.error) {
    throw new Error('falha ao criar o jogo de catálogo');
  }
  return game.data.id;
}

async function ownGame(user: TestUser, gameId: string) {
  const { error } = await admin()
    .from('user_games')
    .insert({ id: uuidv7(), user_id: user.id, game_id: gameId, visibility: 'PRIVATE' });
  if (error) {
    throw new Error('falha ao criar o jogo do usuário');
  }
}

async function wish(user: TestUser, gameId: string) {
  const { error } = await admin()
    .from('wishlist_items')
    .insert({ id: uuidv7(), user_id: user.id, game_id: gameId });
  if (error) {
    throw new Error('falha ao criar o item da wishlist');
  }
}

function uuidv7(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const ms = BigInt(Date.now());
  for (let i = 0; i < 6; i++) {
    bytes[i] = Number((ms >> BigInt(8 * (5 - i))) & 0xffn);
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x70;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function storeCalls(): Promise<Record<string, number>> {
  const response = await fetch(`${STORE}/stats`);
  return (await response.json()) as Record<string, number>;
}

beforeAll(async () => {
  const health = await fetch(`${STORE}/health`).catch(() => null);
  if (!health?.ok) {
    throw new Error('Steam simulada fora do ar: node supabase/functions/tests/fake-steam.ts');
  }
});

describe('prices-refresh', () => {
  let a: TestUser;
  let b: TestUser;
  const games = { hades: '', demo: '', noprice: '', nosteam: '' };

  beforeAll(async () => {
    a = await createUser('prca');
    b = await createUser('prcb');
    games.hades = await steamGame('1000001', 'Hades Simulado');
    games.demo = await steamGame('1000002', 'Jogo Steam Sem Par Demo');
    games.noprice = await steamGame('1000003', 'Outro Jogo Fictício');
    games.nosteam = await plainGame(`Jogo Sem Steam ${String(Date.now())}`);
    await ownGame(a, games.hades);
    await ownGame(a, games.noprice);
    await wish(a, games.demo);
  });

  // Os outros arquivos de integração usam os mesmos appids simulados: sem sobras no catálogo.
  afterAll(async () => {
    const service = admin();
    const refs = await service
      .from('game_external_refs')
      .select('game_id')
      .eq('source', 'STEAM')
      .in('external_id', ['1000001', '1000002', '1000003', '1000010']);
    const ids = [
      ...new Set([
        ...(refs.data ?? []).map((ref) => ref.game_id),
        ...Object.values(games).filter((id) => id !== ''),
      ]),
    ];
    if (ids.length === 0) {
      return;
    }
    await service.from('wishlist_items').delete().in('game_id', ids);
    await service.from('user_games').delete().in('game_id', ids);
    await service.from('game_external_refs').delete().in('game_id', ids);
    await service.from('games').delete().in('id', ids);
  });

  it('sem token, recusa; escopo inválido, 400', async () => {
    expect((await callFunction('prices-refresh', { body: {} })).status).toBe(401);
    expect(
      await callFunction('prices-refresh', { token: a.token, body: { scope: 'tudo' } }),
    ).toEqual({ status: 400, body: { error: 'invalid_request' } });
  });

  it('grava preço da Steam, melhor preço entre lojas, menor histórico, tipo e empresas', async () => {
    const response = await callFunction('prices-refresh', {
      token: a.token,
      body: { scope: 'all' },
    });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'ok', updated: 3, remaining: 0, limited: false });
    expect(JSON.stringify(response.body)).not.toContain(FAKE_ITAD_KEY);

    const prices = await a.client.rpc('catalog_prices', {
      p_game_ids: [games.hades, games.demo],
    });
    const hades = (prices.data as Record<string, Record<string, Record<string, unknown>>>)[
      games.hades
    ];
    expect(hades?.steam).toMatchObject({
      amount: 29.99,
      regular: 59.99,
      discount: 50,
      currency: 'BRL',
    });
    expect(hades?.best).toMatchObject({ amount: 24.5, store: 'gog', source: 'ITAD' });
    expect(hades?.low).toMatchObject({ amount: 19.9, store: 'Steam', on: '2024-06-27' });
    expect(hades?.store).toMatchObject({
      developers: ['Estúdio Simulado'],
      publishers: ['Editora Simulada'],
      windows: true,
      mac: false,
      linux: true,
    });

    const type = await admin().from('games').select('app_type').eq('id', games.demo).single();
    expect(type.data?.app_type).toBe('DEMO');
    const none = await admin()
      .from('game_store_data')
      .select('steam_status')
      .eq('game_id', games.noprice)
      .single();
    expect(none.data?.steam_status).toBe('NO_PRICE');
  });

  it('cache de 1 dia: chamar de novo não consulta a Steam outra vez', async () => {
    const before = await storeCalls();
    const again = await callFunction('prices-refresh', { token: a.token, body: { scope: 'all' } });
    expect(again.body).toMatchObject({ status: 'ok', updated: 0, remaining: 0 });
    // "Atualizar preços" aceita 1 hora, não menos.
    const forced = await callFunction('prices-refresh', {
      token: a.token,
      body: { scope: 'all', force: true },
    });
    expect(forced.body).toMatchObject({ status: 'ok', updated: 0, remaining: 0 });
    expect(await storeCalls()).toEqual(before);
  });

  it('jogo sem appid é achado no ITAD pelo título; jogo manual nunca recebe preço', async () => {
    const c = await createUser('prcc');
    await ownGame(c, games.nosteam);
    const manual = await admin()
      .from('games')
      .insert({ title: 'Manual de C', owner_user_id: c.id })
      .select('id')
      .single();
    await ownGame(c, manual.data?.id ?? '');
    const response = await callFunction('prices-refresh', { token: c.token, body: {} });
    expect(response.body).toMatchObject({ status: 'ok', remaining: 0 });
    const rows = await c.client
      .from('price_observations')
      .select('source')
      .eq('game_id', manual.data?.id ?? '');
    expect(rows.data).toHaveLength(0);
  });

  it('usuário sem jogos não atualiza nada (a fila é só do próprio usuário)', async () => {
    const response = await callFunction('prices-refresh', { token: b.token, body: {} });
    expect(response.body).toMatchObject({ status: 'ok', updated: 0, remaining: 0 });
  });

  it('o cliente não escreve nas tabelas de preço', async () => {
    const write = await a.client
      .from('price_observations')
      .insert({ game_id: games.hades, source: 'STEAM', store: 'x', amount: 0 });
    expect(write.error).not.toBeNull();
    const rpc = await a.client.rpc('prices_apply', { p_items: [{ game_id: games.hades }] });
    expect(rpc.error).not.toBeNull();
  });

  it('429 da Steam: grava o que deu, avisa "limited" e deixa o resto para a retomada', async () => {
    const d = await createUser('prcd');
    const limited = await steamGame('1000010', 'AAA Limite da Steam');
    const fine = await steamGame('1000001', 'Hades Simulado');
    await ownGame(d, limited);
    await ownGame(d, fine);
    await admin()
      .from('game_store_data')
      .update({ steam_checked_at: '2020-01-01T00:00:00Z', itad_checked_at: '2020-01-01T00:00:00Z' })
      .eq('game_id', fine);
    const response = await callFunction('prices-refresh', { token: d.token, body: {} });
    expect(response.body).toMatchObject({ status: 'ok', limited: true });
    const marked = await admin()
      .from('game_store_data')
      .select('steam_checked_at')
      .eq('game_id', limited)
      .maybeSingle();
    expect(marked.data?.steam_checked_at ?? null).toBeNull();
  });

  it('429 do ITAD com espera longa: não insiste e não marca o jogo como consultado', async () => {
    const e = await createUser('prce');
    const slow = await steamGame('1000020', 'Jogo ITAD Lento');
    await ownGame(e, slow);
    const response = await callFunction('prices-refresh', { token: e.token, body: {} });
    expect(response.body).toMatchObject({ status: 'ok', limited: true });
    const row = await admin()
      .from('game_store_data')
      .select('itad_checked_at')
      .eq('game_id', slow)
      .maybeSingle();
    expect(row.data?.itad_checked_at ?? null).toBeNull();
  });

  it('franquias (ADR-109): a edição vai para a série certa, no lugar do original', async () => {
    const g = await createUser('prcg');
    const service = admin();
    const ids: string[] = [];
    for (const [igdb, title] of [
      ['810000', 'Farol'],
      ['810001', 'Farol: Maré Alta'],
      ['810010', 'Farol: Maré Baixa GOTY'],
    ] as const) {
      const id = await plainGame(title);
      ids.push(id);
      const ref = await service
        .from('game_external_refs')
        .insert({ game_id: id, source: 'IGDB', external_id: igdb });
      expect(ref.error).toBeNull();
      await ownGame(g, id);
    }
    const run = () =>
      callFunction('prices-refresh', { token: g.token, body: { scope: 'franchises' } });
    expect((await run()).body).toEqual({ status: 'ok', updated: 3, remaining: 0, limited: false });
    const { data } = await g.client.rpc('my_franchises');
    const franchises = data as { name: string; members: Record<string, unknown>[] }[];
    expect(franchises.map(({ name }) => name)).toEqual(['Farol', 'Farol: Maré']);
    const owned = franchises[1]?.members.filter((member) => member.user_game_id !== null);
    expect(franchises[1]?.members).toHaveLength(3);
    expect(owned?.map((member) => member.title)).toEqual(['Farol: Maré Alta', 'Farol: Maré Baixa']);
    const id = (data as { id: string }[])[1]?.id ?? '';
    const games = await g.client.rpc('franchise_games', { p_franchise: id });
    expect(games.data).toContainEqual(
      expect.objectContaining({
        title: 'Farol: Maré Cheia',
        user_game_id: null,
        platforms: ['PC'],
        summary: 'A terceira maré.',
      }),
    );
    // ADR-113: o ajuste da pessoa sobrevive a uma busca nova; a lista aceita jogo que ela não tem.
    const hide = await g.client.rpc('set_franchise_game', {
      p_franchise: id,
      p_in: false,
      p_igdb_game_id: 810003,
    });
    expect(hide.error).toBeNull();
    const wanted = await plainGame('Farol que ainda não tenho');
    ids.push(wanted);
    const list = uuidv7();
    expect(
      (await g.client.from('collections').insert({ id: list, name: 'Universo' })).error,
    ).toBeNull();
    for (let again = 0; again < 2; again += 1) {
      const { error } = await g.client
        .from('collection_wanted')
        .upsert(
          { collection_id: list, game_id: wanted },
          { onConflict: 'collection_id,game_id', ignoreDuplicates: true },
        );
      expect(error).toBeNull();
    }
    await ownGame(g, wanted);
    expect((await g.client.from('collection_wanted').select('id')).data).toEqual([]);
    expect(
      (await g.client.from('collection_games').select('id').eq('collection_id', list)).data,
    ).toHaveLength(1);
    expect((await run()).body).toMatchObject({ status: 'ok' });
    const after = (await g.client.rpc('my_franchises')).data as typeof franchises;
    expect(after.find(({ name }) => name === 'Farol: Maré')?.members).toHaveLength(2);
    await service.from('user_games').delete().in('game_id', ids);
    await service.from('game_external_refs').delete().in('game_id', ids);
    await service.from('games').delete().in('id', ids);
  });

  it('cota por usuário: passando de 12 chamadas por hora, rate_limited', async () => {
    const f = await createUser('prcf');
    let last: Record<string, unknown> = {};
    for (let index = 0; index < 13; index++) {
      last = (await callFunction('prices-refresh', { token: f.token, body: {} })).body;
    }
    expect(last).toEqual({ status: 'error', code: 'rate_limited' });
  });
});
