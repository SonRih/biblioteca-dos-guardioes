import { expect, test } from '@playwright/test';

import { capture, readyUser, seedRatedCompletions, signIn } from './helpers';

/**
 * Nota consolidada (Fase 14.2B): sem nota do dono, a página do jogo mostra a média das conclusões
 * e nada é gravado até o dono pedir ("Usar como minha nota").
 */
test('nota consolidada: média das conclusões e atalho para usar como minha nota', async ({
  page,
}, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'notm' : 'notd');
  const title = `Brick ${user.username.slice(-4)}`;
  const userGameId = await seedRatedCompletions(user.username, title);
  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await page.goto(`/biblioteca/jogo/${userGameId}`);
  const note = page.getByLabel('Nota derivada das conclusões');
  await expect(note).toContainText('6');
  await expect(note).toContainText('média de 2 conclusões');
  await expect(page.getByRole('combobox', { name: 'Nota', exact: true })).toHaveValue('');
  await capture(page, testInfo, 'f142-nota-consolidada');

  await note.getByRole('button', { name: /como minha nota/ }).click();
  await expect(page.getByText('Nota 6/10 salva.')).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Nota', exact: true })).toHaveValue('6');
  await expect(page.getByText(/Média das notas das conclusões: 6/)).toBeVisible();
});
