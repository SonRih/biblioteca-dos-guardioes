import { expect, test } from '@playwright/test';

import { readyUser, seedStatsUser, signIn } from './helpers';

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

  await page
    .getByRole('combobox', { name: 'Plataforma', exact: true })
    .selectOption({ label: 'PlayStation' });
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
