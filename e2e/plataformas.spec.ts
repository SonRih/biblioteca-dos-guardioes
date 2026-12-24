import { expect, test } from '@playwright/test';

import { readyUser, signIn } from './helpers';

/** Fase 13B: console específico, plataforma própria ("Mega Drive") e filtro por família. */
test('jogo no PS2 e plataforma própria Mega Drive', async ({ page }, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'plam' : 'plad');
  const title = `Cartucho ${user.username.slice(-4)}`;

  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
  await page.goto('/biblioteca/adicionar');
  await page.getByLabel('Buscar jogo').fill(title);
  await page.getByRole('button', { name: 'Não encontrei — cadastrar manualmente' }).click();
  await page.getByLabel('Título').fill(title);

  const group = page.getByRole('group', { name: 'Onde você tem ou joga' });
  await group.getByRole('button', { name: /PlayStation/ }).click();
  await group.getByRole('button', { name: 'PS2', exact: true }).click();
  await page.getByLabel('Outra plataforma').fill('Mega Drive');
  await page.getByRole('button', { name: 'Adicionar plataforma' }).click();
  await expect(group.getByRole('button', { name: 'Mega Drive' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Cadastrar e adicionar' }).click();
  await expect(page.getByRole('article', { name: title })).toBeVisible();

  // O filtro "PlayStation" inclui o jogo que está no PS2.
  await page.getByRole('button', { name: /^Filtros/ }).click();
  await page
    .getByRole('combobox', { name: 'Plataforma', exact: true })
    .selectOption({ label: 'PlayStation (1)' });
  await expect(page.getByRole('article', { name: title })).toBeVisible();

  // A plataforma própria segue na conta depois de recarregar.
  await page.reload();
  await page.getByRole('article', { name: title }).getByRole('link').first().click();
  await page.getByRole('button', { name: 'Editar detalhes' }).click();
  await expect(page.getByRole('button', { name: 'Mega Drive', pressed: true })).toBeVisible();
});
