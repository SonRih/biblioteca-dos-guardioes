import { expect, test } from '@playwright/test';

import { capture } from './helpers';

/** Textos legais finais (Fase 14.3E): sem aviso de rascunho, responsável, contato e idade mínima. */
test('privacidade e termos: texto final, com responsável e contato', async ({ page }, testInfo) => {
  await page.goto('/privacidade');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Política de privacidade' }),
  ).toBeVisible();
  await expect(page.getByText('RASCUNHO')).toHaveCount(0);
  await expect(page.getByText('Richard Souza')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'bibliotecadosguardioes@gmail.com' }).first(),
  ).toHaveAttribute('href', 'mailto:bibliotecadosguardioes@gmail.com');
  await capture(page, testInfo, 'f143-privacidade');

  await page.goto('/termos');
  await expect(page.getByRole('heading', { level: 1, name: 'Termos de uso' })).toBeVisible();
  await expect(page.getByText('16 anos ou mais')).toBeVisible();
  await capture(page, testInfo, 'f143-termos');
});
