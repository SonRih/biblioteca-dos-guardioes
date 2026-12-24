import { expect, test } from '@playwright/test';

import { createClient } from '@supabase/supabase-js';

import { localSupabase, makeStatsPublic, readyUser, seedStatsUser, signIn } from './helpers';

/**
 * Estatísticas ponta a ponta contra o Supabase local (RPCs reais):
 * abrir → filtrar por plataforma → os números mudam.
 */
test('estatísticas: filtrar por plataforma muda os números', async ({ page }, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'estm' : 'estd');
  await seedStatsUser(user.username);
  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await page.goto('/estatisticas?periodo=vida');
  await expect(page.getByRole('heading', { level: 1, name: 'Estatísticas' })).toBeVisible();
  const numbers = page.getByLabel('Números do período');
  await expect(numbers.getByText('3 h', { exact: true }).first()).toBeVisible();

  // No celular, os filtros além do período abrem no botão.
  const toggle = page.getByRole('button', { name: /^Filtros/ });
  if (await toggle.isVisible()) await toggle.click();
  await page
    .getByRole('combobox', { name: 'Plataforma', exact: true })
    .selectOption({ label: 'PlayStation (todas)' });
  await expect(page).toHaveURL(/plataforma=/);
  await expect(numbers.getByText('1 h', { exact: true }).first()).toBeVisible();

  await page.getByRole('link', { name: 'Tempo' }).click();
  await expect(page.getByRole('figure', { name: 'Jogos mais jogados' })).toContainText(
    'Torre do Console',
  );
  await expect(page.getByRole('figure', { name: 'Jogos mais jogados' })).not.toContainText(
    'Ilha das Horas',
  );
});

test('resumo do ano e estatísticas no perfil público', async ({ page, browser }, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'resm' : 'resd');
  await seedStatsUser(user.username);
  const year = new Date(Date.now() - 86_400_000).getFullYear();

  await test.step('o resumo do ano carrega', async () => {
    await signIn(page, user);
    await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Sua crônica' })).toContainText('3 h');
    await page.goto(`/estatisticas/ano/${String(year)}`);
    await expect(
      page.getByRole('heading', { level: 1, name: `Seu ${String(year)}` }),
    ).toBeVisible();
    await expect(page.getByText(/Você jogou 3 h em 2 sessões/)).toBeVisible();
  });

  const visitor = await browser.newContext();
  const anonymous = await visitor.newPage();

  await test.step('"Só eu" (padrão): o visitante não vê estatísticas', async () => {
    await makeStatsPublic(user.username, 'Torre do Console');
    const { url, serviceKey } = localSupabase();
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const profile = await admin
      .from('profiles')
      .select('id')
      .eq('username', user.username)
      .single();
    await admin
      .from('user_settings')
      .update({ stats_visibility: 'PRIVATE' })
      .eq('user_id', profile.data?.id ?? '');
    await anonymous.goto(`/u/${user.username}`);
    await expect(
      anonymous.getByRole('heading', { level: 1, name: user.displayName }),
    ).toBeVisible();
    await expect(anonymous.getByRole('list', { name: 'Outras seções' })).toContainText(
      'Estatísticas',
    );
    await expect(anonymous.getByRole('heading', { name: /Estatísticas de/ })).toHaveCount(0);
  });

  await test.step('"Público": o visitante vê só o que é público', async () => {
    await makeStatsPublic(user.username, 'Torre do Console');
    await anonymous.reload();
    await expect(
      anonymous.getByRole('heading', {
        name: `Estatísticas de ${String(new Date().getFullYear())}`,
      }),
    ).toBeVisible();
    // Só o jogo público (1 h); o privado (2 h) não entra.
    await expect(anonymous.getByLabel(/Números de/)).toContainText('1 h');
    await expect(anonymous.getByLabel(/Números de/)).not.toContainText('3 h');
  });
  await visitor.close();
});
