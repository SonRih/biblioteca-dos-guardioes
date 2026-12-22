import { expect, test } from '@playwright/test';

import { capture, readyUser, seedRatedCompletions, signIn } from './helpers';

/**
 * Nota consolidada (Fase 14.2B, ADR-083): a nota da primeira conclusão vira a nota do jogo; zerando de
 * novo, a nota do jogo fica e a média aparece como opção ("Usar a média como minha nota").
 */
test('nota consolidada: a primeira conclusão dá a nota e a média vira opção', async ({
  page,
}, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'notm' : 'notd');
  const title = `Brick ${user.username.slice(-4)}`;
  const userGameId = await seedRatedCompletions(user.username, title);
  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await page.goto(`/biblioteca/jogo/${userGameId}`);
  await expect(page.getByRole('combobox', { name: 'Nota', exact: true })).toHaveValue('7');
  await expect(page.getByText(/Média das notas das conclusões: 6/)).toBeVisible();
  await capture(page, testInfo, 'f142-nota-consolidada');

  await page.getByRole('button', { name: 'Usar a média (6) como minha nota' }).click();
  await expect(page.getByText('Nota 6/10 salva.')).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Nota', exact: true })).toHaveValue('6');
  await expect(page.getByRole('button', { name: /Usar a média/ })).toHaveCount(0);
});
