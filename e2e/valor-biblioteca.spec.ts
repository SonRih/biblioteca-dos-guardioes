import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import type { Database } from '../src/infrastructure/supabase/database.types';

import { capture, localSupabase, readyUser, signIn, uuidv7 } from './helpers';

/**
 * Valor da biblioteca, "Quanto paguei?", wishlist com preços e página do jogo (Fase 14). Os preços
 * entram direto pelo service role (como a função prices-refresh faz): nenhum acesso à Steam nem ao
 * IsThereAnyDeal reais. O que o dono paga fica privado e é o que vale; o resto é estimativa marcada.
 */
test('valor da biblioteca, preço pago, wishlist com preços e dados do jogo', async ({
  page,
}, testInfo) => {
  const mobile = testInfo.project.name === 'mobile';
  const user = await readyUser(mobile ? 'valm' : 'vald');
  const { url, serviceKey } = localSupabase();
  const admin = createClient<Database>(url, serviceKey, { auth: { persistSession: false } });
  const profile = await admin.from('profiles').select('id').eq('username', user.username).single();
  if (profile.error) throw new Error('perfil não encontrado');
  const userId = profile.data.id;
  const tag = mobile ? 'M' : 'D';

  const platform = async (slug: string) => {
    const { data } = await admin.from('platforms').select('id').eq('slug', slug).single();
    if (!data) throw new Error(`plataforma ${slug} não encontrada`);
    return data.id;
  };
  const steam = await platform('steam');
  const epic = await platform('epic');

  const catalogGame = async (title: string, appType = 'GAME') => {
    const game = await admin
      .from('games')
      .insert({ title, app_type: appType as 'GAME' })
      .select('id')
      .single();
    if (game.error) throw new Error('falha ao criar o jogo do catálogo');
    return game.data.id;
  };
  const own = async (gameId: string, platformId: string, seconds: number) => {
    const id = uuidv7();
    const added = await admin.from('user_games').insert({
      id,
      user_id: userId,
      game_id: gameId,
      status: 'BACKLOG',
      visibility: 'PRIVATE',
    });
    if (added.error) throw new Error('falha ao criar o jogo da biblioteca');
    await admin
      .from('user_game_platforms')
      .insert({ id: uuidv7(), user_id: userId, user_game_id: id, platform_id: platformId });
    if (seconds > 0) {
      await admin.from('playtime_snapshots').insert({
        id: uuidv7(),
        user_id: userId,
        user_game_id: id,
        source: 'MANUAL',
        total_seconds: seconds,
      });
    }
    return id;
  };
  const price = async (
    gameId: string,
    amount: number,
    low: number | null,
    discount: number | null = null,
  ) => {
    await admin.from('price_observations').insert({
      game_id: gameId,
      source: 'ITAD',
      store: 'steam',
      amount,
      regular_amount: discount ? Math.round((amount / (1 - discount / 100)) * 100) / 100 : amount,
      discount_percent: discount,
      url: 'https://store.steampowered.com/app/1/',
    });
    if (low !== null) {
      await admin
        .from('price_lows')
        .insert({ game_id: gameId, amount: low, store: 'steam', lowest_on: '2025-06-26' });
    }
  };

  const hades = await catalogGame(`Hades Valor ${tag}`);
  const celeste = await catalogGame(`Celeste Valor ${tag}`);
  const semPreco = await catalogGame(`Sem Preço ${tag}`);
  const demo = await catalogGame(`Demo Valor ${tag}`, 'DEMO');
  const epicGame = await catalogGame(`Epic Valor ${tag}`);
  const desejo = await catalogGame(`Desejo Valor ${tag}`);
  await price(hades, 73.9, 36.9, 50);
  await price(celeste, 36.5, 20);
  await price(epicGame, 99.9, 59.9);
  await price(desejo, 45, 30, 20);
  // Tudo "consultado agora": a atualização automática (1 vez por dia por jogo) não mexe no que foi
  // preparado aqui, nem no CI, onde a função de preços existe e fala com a Steam/ITAD simulados.
  const now = new Date().toISOString();
  const fresh = {
    steam_checked_at: now,
    steam_status: 'OK',
    itad_checked_at: now,
    itad_status: 'OK',
  };
  for (const id of [celeste, semPreco, demo, epicGame, desejo]) {
    await admin.from('game_store_data').insert({ game_id: id, ...fresh });
  }
  await admin.from('game_store_data').insert({
    game_id: hades,
    developers: ['Supergiant Games'],
    publishers: ['Supergiant Games'],
    supports_windows: true,
    supports_mac: true,
    supports_linux: false,
    ...fresh,
  });

  const ugHades = await own(hades, steam, 40 * 3600);
  await own(celeste, steam, 10 * 3600);
  await own(semPreco, steam, 2 * 3600);
  await own(demo, steam, 3 * 3600);
  const ugEpic = await own(epicGame, epic, 5 * 3600);
  await admin.from('game_purchases').insert({
    id: uuidv7(),
    user_id: userId,
    user_game_id: ugHades,
    store: 'Steam',
    amount: 30,
    currency: 'BRL',
  });
  await admin.from('game_purchases').insert({
    id: uuidv7(),
    user_id: userId,
    user_game_id: ugEpic,
    store: 'Epic',
    amount: 60,
    currency: 'BRL',
  });
  await admin.from('wishlist_items').insert({
    id: uuidv7(),
    user_id: userId,
    game_id: desejo,
    priority: 1,
    accept_price_max: 40,
  });

  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  // Painel: valor, pago, preço médio, custo por hora e horas por tipo.
  await page.goto('/estatisticas?visao=valor');
  const numbers = page.getByLabel('Números da biblioteca');
  await expect(numbers).toContainText('Vale hoje');
  await expect(numbers).toContainText('Pelo menor preço');
  await expect(page.getByLabel('Custo por hora')).toContainText('só os pagos');
  await expect(page.getByLabel('Horas jogadas')).toContainText('Em demos');
  await expect(
    page.getByRole('table', { name: /valeu a pena/i }).getByRole('link', { name: /Hades Valor/ }),
  ).toBeVisible();
  await capture(page, testInfo, 'f14-valor');

  // Filtro por loja.
  await page.goto(`/estatisticas?visao=valor&plataforma=${epic}`);
  const filtered = page.getByRole('table', { name: /valeu a pena/i });
  await expect(filtered.getByRole('link', { name: /Epic Valor/ })).toBeVisible();
  await expect(filtered.getByRole('link', { name: /Hades Valor/ })).toHaveCount(0);
  await capture(page, testInfo, 'f14-valor-loja');

  // Quanto paguei?: o jogo sem preço aparece e salvar tira da lista.
  await page.goto('/estatisticas/quanto-paguei');
  const list = page.getByRole('list', { name: 'Jogos sem preço' });
  await expect(list).toContainText('Sem Preço');
  await capture(page, testInfo, 'f14-quanto-paguei');
  await page.getByLabel(`Quanto paguei em Sem Preço ${tag}`).fill('19,90');
  await page.getByLabel(`Quanto paguei em Sem Preço ${tag}`).press('Enter');
  await expect(list.getByText(`Sem Preço ${tag}`)).toHaveCount(0);

  // Wishlist: preço automático, menor histórico e "Na sua faixa!" (45 > 40: ainda não).
  await page.goto('/wishlist');
  const card = page.getByRole('article', { name: `Desejo Valor ${tag}` });
  await expect(card).toContainText('Melhor preço:');
  await expect(card).toContainText('Menor histórico:');
  await expect(page.getByRole('link', { name: 'IsThereAnyDeal' })).toBeVisible();
  await capture(page, testInfo, 'f14-wishlist');

  // Página do jogo: desenvolvedora, onde roda e preço.
  await page.goto(`/biblioteca/jogo/${ugHades}`);
  const about = page.getByRole('region', { name: 'Sobre o jogo' });
  await expect(about).toContainText('Supergiant Games');
  await expect(about).toContainText('Windows');
  await expect(about).toContainText('Menor preço histórico');
  await capture(page, testInfo, 'f14-jogo');
});
