import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import { localSupabase, readyUser, signIn } from './helpers';

/** Visibilidades do usuário pela service role (o que a tela de privacidade gravaria). */
async function setVisibility(
  username: string,
  values: { profile_visibility?: 'PUBLIC'; achievements_visibility?: 'PUBLIC' | 'PRIVATE' },
) {
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const profile = await admin.from('profiles').select('id').eq('username', username).single();
  const updated = await admin
    .from('user_settings')
    .update(values)
    .eq('user_id', profile.data?.id ?? '');
  if (profile.error || updated.error) {
    throw new Error('falha ao mudar a visibilidade');
  }
}

/**
 * Recompensas ponta a ponta (Fase 8C, ADR-054): a conclusão desbloqueia o
 * Zerador Bronze e o nível 4 (título e borda) → equipar → aparecem no perfil;
 * o visitante só vê a vitrine com a seção Medalhas pública.
 */
test('recompensas: medalha, título, borda e vitrine no perfil', async ({
  page,
  browser,
}, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'recm' : 'recd');
  const title = `Torre ${user.username.slice(-4)}`;

  await test.step('zerar um jogo desbloqueia a medalha', async () => {
    await signIn(page, user);
    await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
    await page.goto('/biblioteca/adicionar');
    await page.getByLabel('Buscar jogo').fill('nao existe zzz');
    await page.getByRole('button', { name: 'Não encontrei — cadastrar manualmente' }).click();
    await page.getByLabel('Título').fill(title);
    await page.getByRole('button', { name: 'Cadastrar e adicionar' }).click();
    await page.getByRole('link', { name: title }).first().click();
    await page.getByRole('tab', { name: 'Conclusões' }).click();
    await page.getByRole('button', { name: 'Registrar conclusão' }).click();
    await page
      .getByRole('dialog', { name: 'Registrar conclusão' })
      .getByRole('button', { name: 'Registrar conclusão' })
      .click();
    await expect(page.getByRole('heading', { name: '1ª conclusão' })).toBeVisible();

    await page.goto('/medalhas');
    await expect(page.getByRole('article', { name: 'Zerador Bronze' })).toContainText(
      'Zerou 1 jogo',
    );
  });

  await test.step('equipar título e borda e montar a vitrine', async () => {
    await page.goto('/configuracoes/perfil');
    const region = page.getByRole('region', { name: 'Título, moldura, banner e vitrine' });
    await region.getByLabel('Título').selectOption({ label: 'Guardião Iniciante' });
    await expect(page.getByText('Título salvo.')).toBeVisible();
    await region.getByLabel('Moldura da foto').selectOption({ label: 'Moldura Grafite' });
    await expect(page.getByText('Moldura salva.')).toBeVisible();
    await region.getByLabel('Banner do perfil').selectOption({ label: 'Banner Grafite' });
    await expect(page.getByText('Banner salvo.')).toBeVisible();
    await region.getByRole('checkbox', { name: /Zerador Bronze/ }).check();
    await region.getByRole('button', { name: 'Salvar vitrine' }).click();
    await expect(page.getByText('Vitrine salva.')).toBeVisible();

    await page.goto(`/u/${user.username}`);
    await expect(page.getByText('Guardião Iniciante')).toBeVisible();
    await expect(page.locator('[data-border="border-graphite"]')).toBeVisible();
    await expect(page.locator('[data-banner="banner-graphite"]')).toBeAttached();
    await expect(page.getByRole('region', { name: 'Vitrine' })).toContainText('Zerador Bronze');
  });

  const visitor = await browser.newContext();
  const anonymous = await visitor.newPage();

  await test.step('Medalhas "Só eu": o visitante vê o cartão, mas não a vitrine', async () => {
    await setVisibility(user.username, { profile_visibility: 'PUBLIC' });
    await anonymous.goto(`/u/${user.username}`);
    await expect(
      anonymous.getByRole('heading', { level: 1, name: user.displayName }),
    ).toBeVisible();
    await expect(anonymous.getByText('Guardião Iniciante')).toBeVisible();
    await expect(anonymous.getByRole('region', { name: 'Vitrine' })).toHaveCount(0);
  });

  await test.step('Medalhas "Público": o visitante vê a vitrine', async () => {
    await setVisibility(user.username, { achievements_visibility: 'PUBLIC' });
    await anonymous.reload();
    await expect(anonymous.getByRole('region', { name: 'Vitrine' })).toContainText(
      'Zerador Bronze',
    );
  });

  await visitor.close();
});
