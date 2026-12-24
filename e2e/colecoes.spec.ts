import { expect, test } from '@playwright/test';

import { readyUser, seedStatsUser, signIn } from './helpers';

/**
 * Listas ponta a ponta contra o Supabase local: criar "No radar" pela
 * sugestão → adicionar um jogo pela ação rápida do card → filtrar a
 * Biblioteca pela lista. O status do jogo não muda (ADR-012).
 */
test('listas: criar "No radar", adicionar jogo e filtrar a biblioteca', async ({
  page,
}, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'colm' : 'cold');
  await seedStatsUser(user.username);
  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await test.step('criar a lista sugerida', async () => {
    await page.goto('/colecoes');
    await page.getByRole('button', { name: 'Criar a lista No radar' }).click();
    await expect(page.getByRole('link', { name: /No radar/ })).toBeVisible();
  });

  await test.step('adicionar pelo card da biblioteca', async () => {
    await page.goto('/biblioteca');
    await page.getByRole('button', { name: 'Listas de Torre do Console' }).click();
    const dialog = page.getByRole('dialog', { name: 'Listas de Torre do Console' });
    await dialog.getByRole('checkbox', { name: /No radar/ }).click();
    await expect(dialog.getByRole('checkbox', { name: /No radar/ })).toBeChecked();
    await expect(page.getByText('Adicionado a "No radar".')).toBeVisible();
    await dialog.getByRole('button', { name: 'Pronto' }).click();
  });

  await test.step('filtrar a biblioteca pela lista', async () => {
    await page.getByRole('button', { name: /^Filtros/ }).click();
    await page.getByRole('combobox', { name: 'Lista' }).selectOption({ label: 'No radar' });
    await expect(page).toHaveURL(/lista=/);
    await expect(page.getByRole('article', { name: 'Torre do Console' })).toBeVisible();
    await expect(page.getByRole('article', { name: 'Ilha das Horas' })).toHaveCount(0);
  });

  await test.step('o detalhe da lista mostra o jogo, com o status de antes', async () => {
    await page.goto('/colecoes');
    await page.getByRole('link', { name: /No radar/ }).click();
    const list = page.getByRole('list', { name: 'Jogos de No radar' });
    await expect(list).toContainText('Torre do Console');
    await expect(list).toContainText('Jogando');
  });
});
