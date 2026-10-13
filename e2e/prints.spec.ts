import { mkdirSync } from 'node:fs';

import { expect, test, type Page } from '@playwright/test';

import { signIn } from './helpers';

/**
 * Prints do relatório com a biblioteca de demonstração (`pnpm seed:demo`).
 * Só roda com E2E_SCREENSHOTS=1 e DEMO_PRINTS=1 (nunca no CI: o CI não tem o demo).
 */
test.skip(
  process.env.E2E_SCREENSHOTS !== '1' || process.env.DEMO_PRINTS !== '1',
  'prints do demo só sob demanda',
);

/** Capas externas: espera a rede e a decodificação de todas as imagens. */
async function settle(page: Page) {
  await page.mouse.move(0, 0);
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() =>
    Array.from(document.images).every((image) => image.complete && image.naturalWidth > 0),
  );
}

async function shot(page: Page, project: string, name: string) {
  mkdirSync('docs/relatorios/img', { recursive: true });
  await settle(page);
  await page.screenshot({
    path: `docs/relatorios/img/${name}-${project}.png`,
    fullPage: true,
    animations: 'disabled',
  });
}

test('prints da Fase 4', async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  await signIn(page, { email: 'demo@guardioes.local', password: 'guardiao-demo-123' });
  await expect(page.getByRole('heading', { name: 'Missão atual' })).toBeVisible();
  await shot(page, project, '30-inicio-missao-atual');

  await page.goto('/biblioteca');
  await expect(page.getByRole('article').first()).toBeVisible();
  await shot(page, project, '31-biblioteca-grade');

  await page.goto('/biblioteca?ver=lista&ordem=tempo');
  await expect(page.getByRole('radio', { name: 'Lista' })).toBeChecked();
  await shot(page, project, '32-biblioteca-lista');

  await page.goto('/biblioteca/adicionar');
  await page.getByLabel('Buscar jogo').fill('borderlands');
  await expect(page.getByText('Na sua biblioteca')).toBeVisible();
  await shot(page, project, '33-adicionar-jogo');

  await page.goto('/biblioteca');
  await page.getByRole('link', { name: 'Just Cause 3' }).click();
  await expect(page.getByRole('heading', { name: 'Tempo de jogo' })).toBeVisible();
  await shot(page, project, '34-pagina-do-jogo');

  const playtime = page.getByRole('region', { name: 'Tempo de jogo' });
  await settle(page);
  await playtime.screenshot({ path: `docs/relatorios/img/35-tempo-de-jogo-${project}.png` });
});
