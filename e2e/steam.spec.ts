import { expect, test } from '@playwright/test';

import { openImportSource, readyUser, seedSteamCatalogGame, signIn } from './helpers';

/**
 * Steam simulada (Fase 12E, ADR-064): conectar → ler → revisar → importar → tempo da Steam no jogo.
 * Roda no CI (Steam e IGDB simulados em supabase/.env); sem rede e sem chave real.
 */
test('Steam: conectar, sincronizar, importar e ver o tempo da Steam no jogo', async ({
  page,
}, testInfo) => {
  await seedSteamCatalogGame();
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'stem' : 'sted');
  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await test.step('perfil que não existe: erro claro', async () => {
    await page.goto('/configuracoes/importar');
    // Assistente (13E): sem fontes, primeiro escolhe-se a Steam.
    await openImportSource(page, /^Steam/);
    await page.getByLabel(/SteamID64, link do perfil/).fill('ninguem-aqui');
    await page.getByRole('button', { name: 'Conectar e ler a biblioteca' }).click();
    await expect(page.getByRole('alert')).toContainText('Não encontrei esse perfil');
  });

  await test.step('conectar pelo link do perfil e ver o resumo', async () => {
    await page
      .getByLabel(/SteamID64, link do perfil/)
      .fill('https://steamcommunity.com/id/guardiao-fake');
    await page.getByRole('button', { name: 'Conectar e ler a biblioteca' }).click();
    await expect(page.getByText(/3 jogos lidos da Steam/)).toBeVisible();
    await expect(page.getByLabel('Resumo da importação')).toContainText('3 jogos · 1 já ligados');
    await expect(page.getByRole('button', { name: 'Sincronizar agora' })).toBeVisible();
  });

  await test.step('sincronizar de novo não duplica', async () => {
    await page.getByRole('button', { name: 'Sincronizar agora' }).click();
    await expect(page.getByLabel('Resumo da importação')).toContainText('3 jogos');
  });

  await test.step('importar o jogo ligado e ver o tempo da Steam', async () => {
    await page.getByRole('button', { name: /Importar os 1 já ligados/ }).click();
    await expect(page.getByLabel('Resumo da importação')).toContainText('1 importados');
    await page.goto('/biblioteca');
    await page.getByRole('link', { name: 'Hades Simulado' }).first().click();
    await expect(page.getByLabel('Fontes de tempo')).toContainText('Steam');
    await expect(page.getByLabel('Fontes de tempo')).toContainText('10 h');
  });
});
