import { expect, test, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import {
  capture,
  localSupabase,
  openImportSource,
  readyUser,
  seedSteamCatalogGame,
  signIn,
  uuidv7,
} from './helpers';

/**
 * Visibilidade da biblioteca importada e pré-visualização honesta (Fase 13.1). Dois amigos:
 * A importa a Steam simulada com o padrão "Amigos" e B vê; um importado antigo ("Só eu") é
 * corrigido pelo aviso, com consentimento; "Ver como: Amigo" mostra a A exatamente o que B vê;
 * um visitante sem conta só vê o que é público.
 */
test('amigos veem a biblioteca importada; pré-visualização bate com a leitura real', async ({
  page,
  browser,
}, testInfo) => {
  await seedSteamCatalogGame();
  const mobile = testInfo.project.name === 'mobile';
  const a = await readyUser(mobile ? 'vism' : 'visd');
  const b = await readyUser(mobile ? 'visbm' : 'visbd');
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  const idOf = async (username: string) => {
    const { data } = await admin.from('profiles').select('id').eq('username', username).single();
    const id: unknown = data?.id;
    if (typeof id !== 'string') throw new Error('perfil não encontrado');
    return id;
  };
  const aId = await idOf(a.username);
  const bId = await idOf(b.username);

  // Amigos; A abre perfil e biblioteca para o público, mas o padrão dos jogos é "Amigos".
  expect(
    (
      await admin
        .from('friendships')
        .insert({ requester_id: aId, addressee_id: bId, status: 'ACCEPTED' })
    ).error,
  ).toBeNull();
  expect(
    (
      await admin
        .from('user_settings')
        .update({
          profile_visibility: 'PUBLIC',
          library_visibility: 'PUBLIC',
          default_game_visibility: 'FRIENDS',
        })
        .eq('user_id', aId)
    ).error,
  ).toBeNull();

  // Um jogo público e um importado antigo (PRIVATE fixo, nunca editado), como as contas reais.
  const addGame = async (title: string, visibility: string, origin: string) => {
    const game = await admin
      .from('games')
      .insert({ title, owner_user_id: aId })
      .select('id')
      .single();
    if (game.error) throw new Error('falha ao criar o jogo');
    const added = await admin.from('user_games').insert({
      id: uuidv7(),
      user_id: aId,
      game_id: game.data.id,
      status: 'BACKLOG',
      visibility: visibility as 'PRIVATE',
      origin: origin as 'IMPORT',
    });
    if (added.error) throw new Error('falha ao criar o jogo da biblioteca');
  };
  await addGame('Jogo Publico', 'PUBLIC', 'MANUAL');
  await addGame('Legado Importado', 'PRIVATE', 'IMPORT');

  const titlesOn = async (p: Page) => {
    const region = p.getByRole('region', { name: /^Biblioteca/ });
    await expect(region).toBeVisible();
    return (await region.getByRole('listitem').locator('span.truncate').allInnerTexts()).sort();
  };

  await signIn(page, a);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await test.step('A importa a Steam simulada com o padrão "Amigos"', async () => {
    await page.goto('/configuracoes/importar');
    await openImportSource(page, /^Steam/);
    await page
      .getByLabel(/SteamID64, link do perfil/)
      .fill('https://steamcommunity.com/id/guardiao-fake');
    await page.getByRole('button', { name: 'Conectar e ler a biblioteca' }).click();
    await expect(page.getByText(/3 jogos lidos da Steam/)).toBeVisible();
    await page.getByRole('button', { name: /Importar os 1 já ligados/ }).click();
    await expect(page.getByLabel('Resumo da importação')).toContainText('1 importados');
  });

  const ctxB = await browser.newContext({
    baseURL: 'http://127.0.0.1:3000',
    locale: 'pt-BR',
    viewport: page.viewportSize() ?? undefined,
    isMobile: mobile,
    hasTouch: mobile,
  });
  const pageB = await ctxB.newPage();
  await signIn(pageB, b);
  await expect(pageB.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await test.step('B (amigo) vê os jogos importados; o legado "Só eu" fica de fora', async () => {
    await pageB.goto(`/u/${a.username}`);
    const titles = await titlesOn(pageB);
    expect(titles).toContain('Hades Simulado');
    expect(titles).toContain('Jogo Publico');
    expect(titles).not.toContain('Legado Importado');
  });

  await test.step('A aplica o padrão pelo aviso (com consentimento) e B passa a ver', async () => {
    await page.goto('/biblioteca');
    const notice = page.getByRole('region', { name: 'Visibilidade dos jogos importados' });
    await expect(notice).toContainText('1 jogo importado está como Só eu');
    await capture(page, testInfo, 'f131-aviso-importados');
    await notice.getByRole('button', { name: /Aplicar o padrão a esses 1/ }).click();
    await expect(notice).toHaveCount(0);

    await pageB.goto(`/u/${a.username}`);
    expect(await titlesOn(pageB)).toContain('Legado Importado');
  });

  await test.step('A usa "Ver como: Amigo" e vê exatamente o que B vê', async () => {
    const seenByB = await titlesOn(pageB);
    await page.goto(`/u/${a.username}?como=amigo`);
    await expect(page.getByRole('status', { name: 'Pré-visualização' })).toContainText(
      'é assim que um amigo vê seu perfil',
    );
    const seenInPreview = await titlesOn(page);
    await capture(page, testInfo, 'f131-previa-amigo');
    expect(seenInPreview).toEqual(seenByB);
  });

  await test.step('Visitante sem conta só vê o que é público, igual à pré-visualização', async () => {
    const ctxV = await browser.newContext({ baseURL: 'http://127.0.0.1:3000', locale: 'pt-BR' });
    const visitor = await ctxV.newPage();
    await visitor.goto(`/u/${a.username}`);
    const seenByVisitor = await titlesOn(visitor);
    expect(seenByVisitor).toEqual(['Jogo Publico']);

    await page.goto(`/u/${a.username}?como=visitante`);
    await expect(page.getByRole('status', { name: 'Pré-visualização' })).toContainText(
      'um visitante sem conta',
    );
    const seenInPreview = await titlesOn(page);
    await capture(page, testInfo, 'f131-previa-visitante');
    expect(seenInPreview).toEqual(seenByVisitor);
    await ctxV.close();
  });

  await test.step('perfil de amigo com a biblioteca fechada diz que é privada', async () => {
    await admin.from('user_settings').update({ library_visibility: 'PRIVATE' }).eq('user_id', aId);
    await pageB.goto(`/u/${a.username}`);
    await expect(pageB.getByText(/A biblioteca de .* é privada\./)).toBeVisible();
    await capture(pageB, testInfo, 'f131-biblioteca-privada');

    await admin.from('user_settings').update({ library_visibility: 'FRIENDS' }).eq('user_id', aId);
    await admin.from('user_games').update({ visibility: 'PRIVATE' }).eq('user_id', aId);
    await pageB.goto(`/u/${a.username}`);
    await expect(pageB.getByText(/ainda não compartilhou jogos com amigos\./)).toBeVisible();
    await capture(pageB, testInfo, 'f131-biblioteca-restrita');
  });

  await ctxB.close();
});
