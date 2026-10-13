import { expect, test } from '@playwright/test';

import { capture, readyUser, signIn } from './helpers';

/**
 * Núcleo da biblioteca ponta a ponta contra o Supabase local:
 * cadastrar jogo manual → aparece na biblioteca → vira o jogo principal →
 * aparece no Início → pausa "Aguardando o grupo" → conclui.
 */
test('jogo manual: biblioteca, missão atual, pausa e conclusão', async ({ page }, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'bibm' : 'bibd');
  const title = `Jogo da Squad ${user.username.slice(-4)}`;
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && /Content Security Policy/i.test(message.text())) {
      errors.push(message.text());
    }
  });

  await test.step('entrar e ver a biblioteca vazia', async () => {
    await signIn(page, user);
    await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
    await expect(page.getByText('Qual é a missão de agora?')).toBeVisible();
    await page.goto('/biblioteca');
    await expect(page.getByText('Sua estante está esperando')).toBeVisible();
  });

  await test.step('cadastrar manualmente', async () => {
    await page.getByRole('link', { name: 'Adicionar jogo' }).first().click();
    await page.getByLabel('Buscar jogo').fill(title);
    await expect(page.getByText(`Nada encontrado para “${title}”.`)).toBeVisible();
    await page.getByRole('button', { name: 'Não encontrei — cadastrar manualmente' }).click();
    await page.getByLabel('Título').fill(title);
    await page.getByLabel('Ano de lançamento (opcional)').fill('2024');
    await page.getByRole('button', { name: 'Cadastrar e adicionar' }).click();
    await expect(page.getByText(`${title} entrou na sua biblioteca.`)).toBeVisible();
    await expect(page.getByRole('article', { name: title })).toBeVisible();
    await expect(page.getByRole('article', { name: title }).getByText('Na fila')).toBeVisible();
  });

  await test.step('definir como jogo principal', async () => {
    await page.getByRole('button', { name: `Ações de ${title}` }).click();
    await page.getByRole('button', { name: 'Definir como jogo principal' }).click();
    await expect(page.getByText(`${title} é sua missão atual.`)).toBeVisible();
    await page.getByRole('link', { name: 'Início' }).first().click();
    await expect(page.getByRole('article', { name: `Jogo principal: ${title}` })).toBeVisible();
  });

  await test.step('pausar aguardando o grupo', async () => {
    await page.goto('/biblioteca');
    await page.getByRole('button', { name: `Ações de ${title}` }).click();
    await page.getByRole('button', { name: 'Pausar…' }).click();
    await page.getByText('Aguardando o grupo', { exact: true }).click();
    await page.getByRole('button', { name: 'Pausar', exact: true }).click();
    const card = page.getByRole('article', { name: title });
    await expect(card.getByText('Pausado · Aguardando o grupo')).toBeVisible();
    // O banco guardou: recarregar mantém.
    await page.reload();
    await expect(card.getByText('Pausado · Aguardando o grupo')).toBeVisible();
  });

  await test.step('concluir', async () => {
    await page.getByRole('button', { name: `Ações de ${title}` }).click();
    await page.getByRole('button', { name: 'Concluir…' }).click();
    await page.getByLabel('Ano da conclusão (opcional)').fill('2026');
    await page.getByRole('button', { name: 'Registrar conclusão' }).click();
    await expect(page.getByText(`${title} concluído. Parabéns!`)).toBeVisible();
    const card = page.getByRole('article', { name: title });
    await expect(card.getByText('Concluído')).toBeVisible();
    await page.getByRole('button', { name: 'Concluído 1' }).click();
    await expect(page).toHaveURL(/status=COMPLETED/);
    await capture(page, testInfo, '20-biblioteca-fluxo');
  });

  expect(errors).toEqual([]);
});
