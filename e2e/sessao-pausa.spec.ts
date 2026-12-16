import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import { localSupabase, readyUser, signIn } from './helpers';

/** Leva os instantes da sessão ativa para trás (service role): o E2E não espera horas. */
async function shapeActiveSession(
  username: string,
  times: { startedMinutesAgo?: number; resumedMinutesAgo?: number },
) {
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const profile = await admin.from('profiles').select('id').eq('username', username).single();
  const minuteAgo = (minutes: number) => {
    const moment = new Date(Date.now() - minutes * 60_000);
    moment.setSeconds(0, 0);
    return moment.toISOString();
  };
  const patch: Record<string, string> = {};
  if (times.startedMinutesAgo !== undefined) {
    patch.started_at = minuteAgo(times.startedMinutesAgo);
  }
  if (times.resumedMinutesAgo !== undefined) {
    patch.resumed_at = minuteAgo(times.resumedMinutesAgo);
  }
  const updated = await admin
    .from('active_sessions')
    .update(patch)
    .eq('user_id', profile.data?.id ?? '');
  if (profile.error || updated.error) {
    throw new Error('falha ao ajustar a sessão ativa');
  }
}

/** Sessão com pausa e "parei às" (Fase 11B, ADR-060): o estado e o tempo são do servidor. */
test('sessão: iniciar, pausar, recarregar, retomar e encerrar com "parei às"', async ({
  page,
}, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'pausam' : 'pausad');
  const title = `Pausa ${user.username.slice(-4)}`;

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
  });

  await test.step('pausar: o relógio para e a pausa sobrevive à recarga', async () => {
    await shapeActiveSession(user.username, { startedMinutesAgo: 240, resumedMinutesAgo: 60 });
    await page.goto('/');
    const card = page.getByRole('region', { name: 'Sessão atual' });
    await card.getByRole('button', { name: `Pausar sessão de ${title}` }).click();
    await expect(card.getByText('Pausada')).toBeVisible();
    await expect(card.getByText(/^1:0[01]:\d\d$/)).toBeVisible();
    await page.reload();
    await expect(card.getByText('Pausada')).toBeVisible();
    await expect(card.getByText(/^1:0[01]:\d\d$/)).toBeVisible();
  });

  await test.step('retomar: volta a correr a partir do acumulado', async () => {
    const card = page.getByRole('region', { name: 'Sessão atual' });
    await card.getByRole('button', { name: `Retomar sessão de ${title}` }).click();
    await expect(card.getByRole('button', { name: `Pausar sessão de ${title}` })).toBeVisible();
    await expect(card.getByText('Pausada')).toHaveCount(0);
  });

  await test.step('esqueci o jogo aberto: encerrar com "parei às"', async () => {
    // O trecho atual começou há 50 min; "parei" há 30 min: 20 min de trecho + 1 h acumulada.
    await shapeActiveSession(user.username, { resumedMinutesAgo: 50 });
    await page.reload();
    const card = page.getByRole('region', { name: 'Sessão atual' });
    await card.getByRole('button', { name: 'Parei às…' }).click();
    const hhmm = await page.evaluate(() => {
      const moment = new Date(Date.now() - 30 * 60_000);
      return `${String(moment.getHours()).padStart(2, '0')}:${String(moment.getMinutes()).padStart(2, '0')}`;
    });
    // Fora do intervalo (antes do último retomar): o app avisa e nada é gravado.
    const early = await page.evaluate(() => {
      const moment = new Date(Date.now() - 120 * 60_000);
      return `${String(moment.getHours()).padStart(2, '0')}:${String(moment.getMinutes()).padStart(2, '0')}`;
    });
    const dialog = page.getByRole('dialog', { name: 'Parei de jogar às…' });
    await dialog.getByLabel('Parei de jogar às').fill(early);
    await dialog.getByRole('button', { name: 'Encerrar e registrar' }).click();
    await expect(dialog.getByRole('alert')).toContainText('precisa ficar entre');
    await dialog.getByLabel('Parei de jogar às').fill(hhmm);
    await dialog.getByRole('button', { name: 'Encerrar e registrar' }).click();
    await expect(
      page.getByText(new RegExp(`Sessão de ${title} registrada: 1 h (19|20|21) min`)),
    ).toBeVisible();
  });

  await test.step('o histórico guarda só o tempo jogado', async () => {
    await page.goto('/biblioteca');
    await page.getByRole('link', { name: title }).first().click();
    await page.getByRole('tab', { name: 'Jornada' }).click();
    await expect(page.getByText(/Jogou 1 h (19|20|21) min/)).toBeVisible();
  });
});
