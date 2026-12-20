import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import type { Database } from '../src/infrastructure/supabase/database.types';
import { capture, localSupabase, openImportSource, readyUser, signIn } from './helpers';

const CSV = readFileSync(
  'src/features/testing/fixtures/zerados-planilha-real-ficticia.csv',
  'utf-8',
);

/**
 * Planilha real (Fase 14.3A, ADR-075): exportação do Google Planilhas com vírgula, datas dd/mm/aa,
 * caixas de seleção, "[feat. …]", consoles variados e replays. Nenhuma linha recusada por data,
 * nenhum companheiro "TRUE" e o mesmo jogo em 3 linhas vira 1 jogo com 3 conclusões.
 */
test('importar a planilha real: datas dd/mm/aa, caixas, feat. e replays', async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'prm' : 'prd');
  const { url, serviceKey } = localSupabase();
  const admin = createClient<Database>(url, serviceKey, { auth: { persistSession: false } });
  const profile = await admin.from('profiles').select('id').eq('username', user.username).single();
  if (profile.error) throw new Error('perfil não encontrado');
  const userId = profile.data.id;

  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await test.step('mapeamento: caixas de seleção nos campos de caixa', async () => {
    await page.goto('/configuracoes/importar');
    await openImportSource(page, /^Planilha/);
    await page.getByLabel('Ou cole a planilha aqui (com a linha de cabeçalho)').fill(CSV);
    await page.getByRole('button', { name: 'Ler o texto colado' }).click();
    await expect(page.getByText('41 linhas lidas')).toBeVisible();
    await expect(page.getByLabel('Foi co-op? (caixa)')).toHaveValue('14');
    await expect(page.getByLabel('Com quem (nomes)')).toHaveValue('');
  });

  await test.step('prévia: resumo, nenhuma linha recusada, replays agrupados', async () => {
    await page.getByRole('button', { name: 'Ver a prévia' }).click();
    const preview = page.getByLabel('Prévia das conclusões');
    await expect(preview.getByRole('listitem').first()).toBeVisible();
    await expect(page.getByText(/\d+ prontas?/).first()).toBeVisible();
    await expect(page.getByLabel('Linhas com problema')).toHaveCount(0);
    await expect(page.getByLabel('Linhas repetidas')).toContainText('Linha 41: igual à linha 7');
    await expect(page.getByText(/Vão virar companheiros/)).toContainText('Caio Fictício');
    await expect(page.getByText(/Vão virar companheiros/)).not.toContainText('TRUE');
    await expect(
      page.getByRole('checkbox', { name: /Criar a plataforma “GBA” \(2 linhas\)/ }),
    ).toBeChecked();
    const re5 = preview.getByRole('listitem').filter({ hasText: 'vezes na planilha' });
    await expect(re5.filter({ hasText: 'Resident Evil 5' })).toHaveCount(3);
    await capture(page, testInfo, 'f143-previa');
  });

  await test.step('importar: 1 jogo com 3 conclusões, dificuldade e nenhum "TRUE"', async () => {
    await page.getByRole('button', { name: /^Importar \d+ conclusões$/ }).click();
    await expect(page.getByText(/Pronto: \d+ conclusões/)).toBeVisible({ timeout: 60_000 });

    const replays = await admin
      .from('game_completions')
      .select('user_game_id, difficulty')
      .eq('user_id', userId)
      .in('completed_on', ['2020-05-02', '2021-04-10', '2022-06-18']);
    expect(replays.data).toHaveLength(3);
    expect(new Set(replays.data?.map((row) => row.user_game_id)).size).toBe(1);
    expect(replays.data?.map((row) => row.difficulty).sort()).toEqual([
      'Hard',
      'Normal',
      'Profissional',
    ]);

    const names = await admin.from('companions').select('name').eq('user_id', userId);
    expect(names.data?.map((row) => row.name)).not.toContain('TRUE');
    expect(names.data?.map((row) => row.name)).toContain('Bia Imaginária');

    const gba = await admin
      .from('platforms')
      .select('id')
      .eq('owner_user_id', userId)
      .eq('name', 'GBA');
    expect(gba.data).toHaveLength(1);
  });
});
