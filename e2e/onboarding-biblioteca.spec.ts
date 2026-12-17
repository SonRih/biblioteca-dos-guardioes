import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import { capture, localSupabase, newUser, seedSteamCatalogGame, signIn } from './helpers';

/**
 * Conta nova → onboarding → "Traga sua biblioteca" com a Steam simulada em um clique → biblioteca
 * preenchida (Fase 13E). Steam e IGDB simulados no CI; nada de rede nem chave real.
 */
test('conta nova traz a biblioteca da Steam em um clique no onboarding', async ({
  page,
}, testInfo) => {
  await seedSteamCatalogGame();
  const user = newUser(testInfo.project.name === 'mobile' ? 'obm' : 'obd');
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const created = await admin.auth.admin.createUser({
    email: user.email,
    password: user.password,
    email_confirm: true,
    user_metadata: { username: user.username, display_name: user.displayName },
  });
  if (created.error) throw new Error('falha ao criar o usuário');

  await signIn(page, user);
  await expect(page.getByRole('heading', { name: 'Boas-vindas à sua biblioteca' })).toBeVisible();
  await page.getByLabel('Nome de usuário').fill(user.username);
  await page.getByLabel('Nome de exibição').fill(user.displayName);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Confirmar e continuar' }).click();

  await expect(page.getByRole('heading', { name: 'Traga sua biblioteca' })).toBeVisible();
  await capture(page, testInfo, 'onboarding-traga-biblioteca');
  await page
    .getByLabel(/Link do seu perfil da Steam/)
    .fill('https://steamcommunity.com/id/guardiao-fake');
  await page.getByRole('button', { name: 'Ler minha Steam' }).click();
  await expect(page.getByText(/Encontramos/)).toContainText('3 jogos');
  await capture(page, testInfo, 'onboarding-encontramos');
  await page.getByRole('button', { name: /Entrar todos como/ }).click();
  await expect(page.getByRole('status')).toContainText('entraram na sua biblioteca');
  await page.getByRole('button', { name: 'Ir para a minha biblioteca' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await page.goto('/biblioteca');
  await expect(page.getByRole('link', { name: 'Hades Simulado' }).first()).toBeVisible();
  // O que não casou fica esperando revisão, avisado na Biblioteca.
  await expect(page.getByRole('note').filter({ hasText: 'esperando' })).toBeVisible();
});
