import { expect, test, type Locator } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import { capture, localSupabase, makeAvatarPng, readyUser, signIn } from './helpers';

/** Envia o formulário do diálogo (em telas pequenas o botão pode ficar sob a borda rolável). */
async function submit(button: Locator) {
  await button.evaluate((element) => {
    (element as HTMLElement).click();
  });
}

/**
 * Offline da jornada (Fase 10B, ADR-058/059): com a conexão cortada, mudar status,
 * registrar sessão manual e concluir com participante por nome; recarregar offline (o
 * app abre pelo service worker e mostra os dados locais); ao voltar, tudo sincroniza
 * sem duplicar linhas nem XP.
 */
test('offline: status, sessão e conclusão na fila, recarga offline e envio sem duplicar', async ({
  page,
  context,
}, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'offm' : 'offd');
  const title = `Ilha Offline ${user.username.slice(-4)}`;

  await test.step('cadastrar o jogo online e abrir as abas (aquece o cache)', async () => {
    await signIn(page, user);
    await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
    await page.goto('/biblioteca/adicionar');
    await page.getByLabel('Buscar jogo').fill('nao existe zzz');
    await page.getByRole('button', { name: 'Não encontrei — cadastrar manualmente' }).click();
    await page.getByLabel('Título').fill(title);
    await page.getByRole('button', { name: 'Cadastrar e adicionar' }).click();
    await page.getByRole('link', { name: title }).first().click();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await page.getByRole('tab', { name: 'Jornada' }).click();
    await page.getByRole('tab', { name: 'Conclusões' }).click();
    await page.getByRole('tab', { name: 'Visão geral' }).click();
    // O service worker precisa estar ativo para a recarga offline.
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await page.getByRole('tab', { name: 'Jornada' }).click();
    await page.getByRole('tab', { name: 'Conclusões' }).click();
    await expect(page.getByText('Tudo sincronizado').first()).toBeVisible();
  });

  await test.step('sem conexão: mudar status, registrar sessão e concluir', async () => {
    await context.setOffline(true);
    await expect(page.getByText('Offline', { exact: false }).first()).toBeVisible();

    await page.getByRole('button', { name: 'Mudar status e destaque' }).click();
    await page.getByRole('button', { name: 'Jogando' }).click();
    await expect(page.getByText(/Salvo neste aparelho|Jogando/).first()).toBeVisible();

    // O cronômetro é só online.
    await expect(page.getByRole('button', { name: `Iniciar sessão de ${title}` })).toBeDisabled();
    await expect(page.getByText('Sem conexão — registre a sessão manualmente.')).toBeVisible();

    await page.getByRole('button', { name: 'Registrar sessão' }).click();
    const session = page.getByRole('dialog', { name: 'Registrar sessão' });
    await session.getByRole('textbox', { name: 'Horas' }).fill('1');
    await session.getByRole('textbox', { name: 'Minutos' }).fill('30');
    await session.getByLabel('Nota curta (opcional)').fill('Sessão sem internet.');
    await submit(session.getByRole('button', { name: 'Registrar' }));

    await page.getByRole('tab', { name: 'Conclusões' }).click();
    await submit(page.getByRole('button', { name: 'Registrar conclusão' }));
    const completion = page.getByRole('dialog', { name: 'Registrar conclusão' });
    await submit(completion.getByText('Co-op online', { exact: true }));
    await completion.getByLabel('Com quem? (opcional)').fill('Bruno');
    await submit(completion.getByRole('button', { name: 'Adicionar' }));
    await submit(completion.getByRole('button', { name: 'Registrar conclusão' }));
    await expect(page.getByRole('heading', { name: '1ª conclusão' })).toBeVisible();
    await expect(page.getByText('Com Bruno')).toBeVisible();

    await expect(
      page.getByText(/Offline · \d+ (alteração|alterações) (pendente|pendentes)/).first(),
    ).toBeVisible();
    await capture(page, testInfo, '10-offline-pendentes');
  });

  await test.step('recarregar offline: o app abre e os dados locais aparecem', async () => {
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await page.getByRole('tab', { name: 'Conclusões' }).click();
    await expect(page.getByRole('heading', { name: '1ª conclusão' })).toBeVisible();
    await expect(
      page.getByText(/Offline · \d+ (alteração|alterações) (pendente|pendentes)/).first(),
    ).toBeVisible();
  });

  await test.step('voltar online: sincroniza sem duplicar', async () => {
    await context.setOffline(false);
    await expect(page.getByText('Tudo sincronizado').first()).toBeVisible({ timeout: 30_000 });

    const { url, serviceKey } = localSupabase();
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const profile = await admin
      .from('profiles')
      .select('id')
      .eq('username', user.username)
      .single();
    const userId = String(profile.data?.id);
    const ug = await admin
      .from('user_games')
      .select('id, status')
      .eq('user_id', userId)
      .is('deleted_at', null);
    expect(ug.data).toHaveLength(1);
    const userGameId = String(ug.data?.[0]?.id);
    expect(ug.data?.[0]?.status).toBe('COMPLETED');
    const sessions = await admin.from('game_sessions').select('id').eq('user_game_id', userGameId);
    expect(sessions.data).toHaveLength(1);
    const completions = await admin
      .from('game_completions')
      .select('id')
      .eq('user_game_id', userGameId);
    expect(completions.data).toHaveLength(1);
    const xp = await admin
      .from('xp_events')
      .select('id, rule_key, source_id')
      .eq('user_id', userId);
    const keys = (xp.data ?? []).map((row) => `${String(row.rule_key)}:${String(row.source_id)}`);
    expect(new Set(keys).size).toBe(keys.length);

    // Forçar mais um envio não cria nada de novo.
    await page.reload();
    await expect(page.getByText('Tudo sincronizado').first()).toBeVisible();
    const again = await admin.from('xp_events').select('id').eq('user_id', userId);
    expect(again.data).toHaveLength(xp.data?.length ?? -1);
  });
});

/**
 * Capturas e momentos offline (Fase 10C): o arquivo fica no aparelho até o envio; a linha só
 * existe depois do upload; ao voltar a conexão, a captura chega uma única vez.
 */
test('offline: captura e momento aguardam o envio e chegam uma vez', async ({
  page,
  context,
}, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'ofcm' : 'ofcd');
  const title = `Arena Offline ${user.username.slice(-4)}`;

  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
  await page.goto('/biblioteca/adicionar');
  await page.getByLabel('Buscar jogo').fill('nao existe zzz');
  await page.getByRole('button', { name: 'Não encontrei — cadastrar manualmente' }).click();
  await page.getByLabel('Título').fill(title);
  await page.getByRole('button', { name: 'Cadastrar e adicionar' }).click();
  await page.getByRole('link', { name: title }).first().click();
  await page.getByRole('tab', { name: 'Capturas' }).click();
  await page.getByRole('tab', { name: 'Jornada' }).click();
  await page.getByRole('tab', { name: 'Capturas' }).click();
  await expect(page.getByText('Tudo sincronizado').first()).toBeVisible();

  await context.setOffline(true);
  const png = await makeAvatarPng(page);
  await page
    .getByLabel('Enviar captura')
    .setInputFiles({ name: 'print.png', mimeType: 'image/png', buffer: png });
  const dialog = page.getByRole('dialog', { name: 'Nova captura' });
  await dialog.getByLabel('Legenda (opcional)').fill('Sem internet');
  await submit(dialog.getByRole('button', { name: 'Enviar captura' }));
  await expect(page.getByRole('button', { name: 'Ampliar Sem internet' })).toBeVisible();
  await expect(
    page.getByText(/Offline · \d+ (alteração|alterações) (pendente|pendentes)/).first(),
  ).toBeVisible();
  await capture(page, testInfo, '10-captura-aguardando');

  await context.setOffline(false);
  await expect(page.getByText('Tudo sincronizado').first()).toBeVisible({ timeout: 30_000 });

  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const profile = await admin.from('profiles').select('id').eq('username', user.username).single();
  const rows = await admin
    .from('captures')
    .select('id, caption')
    .eq('user_id', String(profile.data?.id));
  expect(rows.data).toHaveLength(1);
  expect(rows.data?.[0]?.caption).toBe('Sem internet');
});
