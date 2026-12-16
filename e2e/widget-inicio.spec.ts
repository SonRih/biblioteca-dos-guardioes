import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import { localSupabase, readyUser, signIn } from './helpers';

/** Widget do cronômetro no Início (Fase 11.1A): só aparece quando o cartão "Sessão atual" sai da vista. */
test('Início: iniciar por "Continuar jogando" e rolar a página mostra o widget', async ({
  page,
}, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'widm' : 'widd');
  const title = `Widget ${user.username.slice(-4)}`;
  await page.setViewportSize({
    width: testInfo.project.name === 'mobile' ? 412 : 1280,
    height: 420,
  });

  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
  await page.goto('/biblioteca/adicionar');
  await page.getByLabel('Buscar jogo').fill('nao existe zzz');
  await page.getByRole('button', { name: 'Não encontrei — cadastrar manualmente' }).click();
  await page.getByLabel('Título').fill(title);
  await page.getByRole('button', { name: 'Cadastrar e adicionar' }).click();
  await expect(page.getByRole('link', { name: title }).first()).toBeVisible();

  // Fica "Jogando" para entrar na faixa "Continuar jogando" (o status é do dono; aqui só o preparo do teste).
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const profile = await admin.from('profiles').select('id').eq('username', user.username).single();
  const updated = await admin
    .from('user_games')
    .update({ status: 'PLAYING' })
    .eq('user_id', profile.data?.id ?? '');
  expect(updated.error).toBeNull();

  await page.goto('/');
  const strip = page.getByRole('region', { name: 'Continuar jogando' });
  await strip.getByRole('button', { name: `Iniciar sessão de ${title}` }).click();
  const card = page.getByRole('region', { name: 'Sessão atual' });
  await expect(card).toBeVisible();
  const widget = page.getByRole('complementary', { name: 'Sessão em andamento' });

  await test.step('com o cartão na tela, sem widget', async () => {
    await card.scrollIntoViewIfNeeded();
    await expect(widget).toHaveCount(0);
  });

  await test.step('rolando, o cartão sai da vista e o widget aparece', async () => {
    await page.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight);
    });
    await expect(widget).toBeVisible();
    await expect(widget.getByRole('button', { name: `Pausar sessão de ${title}` })).toBeVisible();
  });

  await test.step('quando o cartão volta à vista, o widget some', async () => {
    await card.scrollIntoViewIfNeeded();
    await expect(widget).toHaveCount(0);
  });
});
