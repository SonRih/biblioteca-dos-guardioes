import { mkdirSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import { openImportSource, readyUser, signIn } from './helpers';

const FIXTURE = 'src/features/testing/fixtures/playnite-ficticio.json';

/**
 * Gera as capturas da página "Como importar sua biblioteca" (public/ajuda/*.png, Fase 13E) a
 * partir do próprio app. Só roda sob demanda: `E2E_AJUDA=1 pnpm exec playwright test ajuda-capturas
 * --project=desktop`. Os dados são fictícios.
 */
test.skip(process.env.E2E_AJUDA !== '1', 'gera as imagens da ajuda só sob demanda');

test('capturas da ajuda de importação', async ({ page }) => {
  mkdirSync('public/ajuda', { recursive: true });
  await page.setViewportSize({ width: 1100, height: 760 });
  const user = await readyUser('ajud');
  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await page.goto('/configuracoes/importar');
  await page.getByRole('list', { name: 'Escolha de onde trazer seus jogos' }).waitFor();
  await page.screenshot({ path: 'public/ajuda/importar-escolher.png', animations: 'disabled' });

  await openImportSource(page, /^Playnite/);
  await page.getByLabel('Arquivo do Playnite').setInputFiles(FIXTURE);
  await page.getByRole('button', { name: 'Enviar 31 jogos para revisão' }).click();
  await expect(page.getByLabel('Resumo da importação')).toContainText('31 jogos');
  // Só o cartão da fonte: o painel de saúde das conexões depende do ambiente.
  await page
    .getByLabel('Resumo da importação')
    .locator('xpath=ancestor::div[contains(@class,"rounded")][1]')
    .screenshot({ path: 'public/ajuda/importar-revisao.png', animations: 'disabled' });
});
