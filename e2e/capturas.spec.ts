import { expect, test } from '@playwright/test';

import { capture, makeAvatarPng, readyUser, signIn } from './helpers';

/**
 * Capturas, momentos e conquistas contra o Supabase local: a imagem é gerada
 * no navegador (sem material de terceiros), preparada no cliente (miniatura
 * WebP, ADR-042), enviada ao Storage e aparece na galeria.
 */
test('jornada: captura, marco e conquista', async ({ page }, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'capm' : 'capd');
  const title = `Arena ${user.username.slice(-4)}`;

  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
  await page.goto('/biblioteca/adicionar');
  await page.getByLabel('Buscar jogo').fill('nao existe zzz');
  await page.getByRole('button', { name: 'Não encontrei — cadastrar manualmente' }).click();
  await page.getByLabel('Título').fill(title);
  await page.getByRole('button', { name: 'Cadastrar e adicionar' }).click();
  await page.getByRole('link', { name: title }).click();

  await test.step('enviar captura e ver na galeria', async () => {
    await page.getByRole('tab', { name: 'Capturas' }).click();
    const png = await makeAvatarPng(page);
    await page
      .getByLabel('Enviar captura')
      .setInputFiles({ name: 'print.png', mimeType: 'image/png', buffer: png });
    const dialog = page.getByRole('dialog', { name: 'Nova captura' });
    await dialog.getByLabel('Legenda (opcional)').fill('Vitória apertada');
    await dialog.getByRole('button', { name: 'Enviar captura' }).click();
    await expect(page.getByText('Captura enviada.')).toBeVisible();

    // Depois de recarregar, vem do Storage por URL assinada (miniatura).
    await page.reload();
    const thumb = page.getByRole('button', { name: 'Ampliar Vitória apertada' });
    await expect(thumb).toBeVisible();
    await expect
      .poll(() => thumb.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    await capture(page, testInfo, '33-capturas-galeria');

    await thumb.click();
    const viewer = page.getByRole('dialog', { name: 'Vitória apertada' });
    await expect(viewer.getByRole('img', { name: 'Vitória apertada' })).toBeVisible();
    await capture(page, testInfo, '34-capturas-ampliada');
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
    await expect(thumb).toBeFocused();
  });

  await test.step('registrar um marco', async () => {
    await page.getByRole('tab', { name: 'Jornada' }).click();
    await page.getByRole('button', { name: 'Registrar momento' }).click();
    const dialog = page.getByRole('dialog', { name: 'Registrar momento' });
    await dialog.getByText('Marco', { exact: true }).click();
    await dialog.getByLabel('Título').fill('Primeiro campeonato');
    await dialog.getByRole('button', { name: 'Registrar' }).click();
    await expect(page.getByText('Marco: Primeiro campeonato')).toBeVisible();
  });

  await test.step('registrar uma conquista manual', async () => {
    await page.getByRole('tab', { name: 'Conquistas' }).click();
    await page.getByRole('button', { name: 'Registrar conquista' }).click();
    const dialog = page.getByRole('dialog', { name: 'Registrar conquista' });
    await dialog.getByLabel('Nome').fill('Invicto');
    await dialog.getByRole('button', { name: 'Registrar' }).click();
    await expect(page.getByText('1 conquista.')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Invicto')).toBeVisible();
    await capture(page, testInfo, '35-conquistas');
  });
});
