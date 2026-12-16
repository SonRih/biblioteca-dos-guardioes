import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import { localSupabase, readyUser, signIn } from './helpers';

/**
 * Leva o início da sessão ativa 20 min para trás (service role): o E2E não
 * espera 20 min de verdade, e o cliente nunca escreve o início (ADR-052).
 */
async function rewindActiveSession(username: string) {
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const profile = await admin.from('profiles').select('id').eq('username', username).single();
  const updated = await admin
    .from('active_sessions')
    .update({
      started_at: new Date(Date.now() - 20 * 60_000).toISOString(),
      resumed_at: new Date(Date.now() - 20 * 60_000).toISOString(),
    })
    .eq('user_id', profile.data?.id ?? '');
  if (profile.error || updated.error) {
    throw new Error('falha ao ajustar a sessão ativa');
  }
}

/** Cronômetro ponta a ponta (Fase 8.5A): o estado é do servidor e sobrevive à recarga. */
test('cronômetro: iniciar, recarregar, encerrar, histórico e XP', async ({ page }, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'cronm' : 'crond');
  const title = `Farol ${user.username.slice(-4)}`;

  await test.step('adicionar um jogo e iniciar a sessão', async () => {
    await signIn(page, user);
    await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
    await page.goto('/biblioteca/adicionar');
    await page.getByLabel('Buscar jogo').fill('nao existe zzz');
    await page.getByRole('button', { name: 'Não encontrei — cadastrar manualmente' }).click();
    await page.getByLabel('Título').fill(title);
    await page.getByRole('button', { name: 'Cadastrar e adicionar' }).click();
    await page.getByRole('link', { name: title }).first().click();
    await page.getByRole('button', { name: `Iniciar sessão de ${title}` }).click();
    await expect(page.getByText(`Sessão de ${title} iniciada.`)).toBeVisible();
    await expect(page.getByText('O status continua o mesmo. Marcar como Jogando?')).toBeVisible();
  });

  await test.step('recarregar: o tempo continua, contado a partir do servidor', async () => {
    await rewindActiveSession(user.username);
    await page.goto('/');
    const card = page.getByRole('region', { name: 'Sessão atual' });
    await expect(card).toContainText(title);
    await expect(card.getByText(/^2\d:\d\d$/)).toBeVisible();
    await page.reload();
    await expect(card.getByText(/^2\d:\d\d$/)).toBeVisible();
    await expect(card).toContainText('Sessão nº 1');
  });

  await test.step('encerrar: a sessão vai para o histórico', async () => {
    const card = page.getByRole('region', { name: 'Sessão atual' });
    await card.getByRole('button', { name: `Encerrar sessão de ${title}` }).click();
    await expect(page.getByText(`Sessão de ${title} registrada: 20 min`)).toBeVisible();
    await expect(card).toHaveCount(0);
    await page.goto('/biblioteca');
    await page.getByRole('link', { name: title }).first().click();
    await page.getByRole('tab', { name: 'Jornada' }).click();
    await expect(page.getByText(/Jogou 20 min/)).toBeVisible();
  });

  await test.step('o XP da sessão aparece no histórico', async () => {
    await page.goto('/progresso');
    await expect(
      page
        .getByRole('list', { name: 'Eventos de XP' })
        .getByText(`Sessão de jogo registrada · ${title}`),
    ).toBeVisible();
  });
});
