import { expect, test } from '@playwright/test';

import { capture, readyUser, seedImportedBatch, signIn } from './helpers';

/**
 * Revisar o que entrou (Fase 14.2D): depois de uma importação grande, o dono corrige 10 jogos de uma
 * vez — a correção sugerida só vale depois de confirmar, e tudo pode ser desfeito.
 */
test('revisão em lote: corrigir 10 jogos importados em poucos cliques', async ({
  page,
}, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'revm' : 'revd');
  await seedImportedBatch(user.username, 10);
  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await page.goto('/revisar');
  await expect(page.getByRole('heading', { level: 1, name: 'Revisar o que entrou' })).toBeVisible();
  const table = page.getByRole('table');
  await expect(table.getByRole('row')).toHaveCount(11);
  await expect(
    page.getByRole('button', { name: 'Na fila com conclusão · 10', exact: true }),
  ).toBeVisible();
  await capture(page, testInfo, 'f142-revisao');

  await test.step('correção sugerida: solo com companheiros vira co-op, só ao confirmar', async () => {
    const note = page.getByText(/10 jogos têm companheiros, mas estão como solo/);
    await expect(note).toBeVisible();
    await note
      .locator('xpath=ancestor::p')
      .getByRole('button', { name: 'Ver e confirmar' })
      .click();
    await page.getByRole('dialog').getByRole('button', { name: 'Mudar para co-op online' }).click();
    await expect(page.getByText('10 jogos atualizados.')).toBeVisible();
    await expect(table.getByRole('row', { name: /Importado 01/ })).toContainText('Co-op online');
  });

  await test.step('selecionar todos e marcar Concluído com nota, num só envio', async () => {
    await page.getByRole('checkbox', { name: 'Selecionar todos os 10' }).check();
    const form = page.getByRole('form', { name: 'Editar os selecionados' });
    await form.getByLabel('Status').selectOption('COMPLETED');
    await form.getByLabel('Nota').selectOption('8.5');
    await capture(page, testInfo, 'f142-revisao-lote');
    await form.getByRole('button', { name: 'Aplicar a 10 jogos' }).click();
    await expect(page.getByText('10 jogos atualizados.').last()).toBeVisible();
    await expect(table.getByRole('row', { name: /Importado 10/ })).toContainText('Concluído');
    await expect(table.getByRole('row', { name: /Importado 10/ })).toContainText('8,5');
  });

  await test.step('desfazer devolve o que havia antes', async () => {
    await page.getByRole('button', { name: 'Desfazer' }).last().click();
    await expect(page.getByText('Desfeito.')).toBeVisible();
    await expect(table.getByRole('row', { name: /Importado 10/ })).toContainText('Na fila');
  });
});
