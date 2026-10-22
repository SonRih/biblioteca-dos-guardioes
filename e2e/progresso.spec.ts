import { expect, test } from '@playwright/test';

import { readyUser, signIn } from './helpers';

/**
 * XP ponta a ponta (Fase 8A, ADR-050): o servidor credita junto com a escrita.
 * Adicionar um jogo (+10) e registrar a conclusão (+150) leva ao nível 4, com
 * o aviso de subida e o motivo no histórico.
 */
test('XP: conclusão aparece no histórico e sobe de nível', async ({ page }, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'xpm' : 'xpd');
  const title = `Farol ${user.username.slice(-4)}`;

  await test.step('começa no nível 1', async () => {
    await signIn(page, user);
    await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Seu progresso\. Nível 1/ })).toBeVisible();
  });

  await test.step('adicionar um jogo', async () => {
    await page.goto('/biblioteca/adicionar');
    await page.getByLabel('Buscar jogo').fill('nao existe zzz');
    await page.getByRole('button', { name: 'Não encontrei — cadastrar manualmente' }).click();
    await page.getByLabel('Título').fill(title);
    await page.getByRole('button', { name: 'Cadastrar e adicionar' }).click();
    await expect(page.getByRole('button', { name: `Ações de ${title}` })).toBeVisible();
  });

  await test.step('registrar a conclusão e subir de nível', async () => {
    await page.getByRole('link', { name: title }).first().click();
    await page.getByRole('tab', { name: 'Conclusões' }).click();
    await page.getByRole('button', { name: 'Registrar conclusão' }).click();
    const dialog = page.getByRole('dialog', { name: 'Registrar conclusão' });
    await dialog.getByRole('button', { name: 'Registrar conclusão' }).click();
    await expect(page.getByRole('heading', { name: '1ª conclusão' })).toBeVisible();
    await expect(page.getByText('Você chegou ao nível 4.')).toBeVisible();
  });

  await test.step('o histórico mostra o motivo de cada XP', async () => {
    await page.getByRole('link', { name: /Seu progresso\. Nível 4/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Seu progresso' })).toBeVisible();
    const events = page.getByRole('list', { name: 'Eventos de XP' });
    await expect(events.getByRole('listitem').first()).toContainText(`Jogo zerado · ${title}`);
    await expect(events.getByRole('listitem').first()).toContainText('+150 XP');
    await expect(events.getByText(`Jogo adicionado à biblioteca · ${title}`)).toBeVisible();
    await expect(page.getByText('160 XP')).toBeVisible();
  });
});
