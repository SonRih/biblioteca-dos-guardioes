import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import type { Database } from '../src/infrastructure/supabase/database.types';
import { capture, localSupabase, openImportSource, readyUser, signIn, uuidv7 } from './helpers';

const CSV = readFileSync('e2e/fixtures/zerados-completo.csv', 'utf-8');

/**
 * Planilha de zerados completa (Fase 14.1A, ADR-070): jogos que já vieram da Steam e estão "Na fila",
 * com a conclusão importada antes, sem dados. Reimportar o mesmo arquivo, agora com Tempo, Tipo e Com
 * quem, completa as conclusões, marca como Concluído (com a confirmação do dono) e leva a nota para
 * "Sua avaliação", com meio ponto, sem duplicar e sem XP.
 */
test('reimportar a planilha completa as conclusões sem retrabalho', async ({ page }, testInfo) => {
  const mobile = testInfo.project.name === 'mobile';
  const user = await readyUser(mobile ? 'zcm' : 'zcd');
  const { url, serviceKey } = localSupabase();
  const admin = createClient<Database>(url, serviceKey, { auth: { persistSession: false } });
  const profile = await admin.from('profiles').select('id').eq('username', user.username).single();
  if (profile.error) throw new Error('perfil não encontrado');
  const userId = profile.data.id;
  const tag = mobile ? 'M' : 'D';

  // Três jogos que já estavam na biblioteca (Steam), "Na fila", cada um com a conclusão antiga sem dados.
  const owned: Record<string, string> = {};
  for (const [title, date] of [
    ['Alan Wake Ficticio', '2024-05-01'],
    ['Green Hell Ficticio', '2023-01-01'],
    ['Just Cause Ficticio', '2022-08-15'],
  ] as const) {
    const unique = `${title} ${tag}`;
    const game = await admin.from('games').insert({ title: unique }).select('id').single();
    if (game.error) throw new Error('falha ao criar o jogo');
    const ugId = uuidv7();
    await admin.from('user_games').insert({
      id: ugId,
      user_id: userId,
      game_id: game.data.id,
      status: 'BACKLOG',
      visibility: 'PRIVATE',
    });
    await admin.from('game_completions').insert({
      id: uuidv7(),
      user_id: userId,
      user_game_id: ugId,
      completed_on: date,
      date_precision: date.endsWith('-01-01') && title.startsWith('Green') ? 'YEAR' : 'DAY',
      kind: 'MAIN',
      visibility: 'PRIVATE',
      origin: 'IMPORT',
    });
    // Dados de antes da 14.6 (ADR-083): hoje a conclusão já leva o jogo a Concluído; aqui o jogo
    // volta a "Na fila" para simular a biblioteca antiga que a planilha corrige.
    await admin.from('user_games').update({ status: 'BACKLOG' }).eq('id', ugId);
    owned[title] = ugId;
  }
  const sheet = CSV.replace(/(Alan Wake|Green Hell|Just Cause) Ficticio/g, `$1 Ficticio ${tag}`);

  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await test.step('prévia didática: o que vai acontecer em cada linha', async () => {
    await page.goto('/configuracoes/importar');
    await openImportSource(page, /^Planilha/);
    await expect(page.getByText('Quais colunas a planilha pode ter?')).toBeVisible();
    await page.getByLabel('Ou cole a planilha aqui (com a linha de cabeçalho)').fill(sheet);
    await page.getByRole('button', { name: 'Ler o texto colado' }).click();
    await expect(page.getByText('4 linhas lidas')).toBeVisible();
    await page.getByRole('button', { name: 'Ver a prévia' }).click();
    const preview = page.getByLabel('Prévia das conclusões');
    const alan = preview.getByRole('listitem').filter({ hasText: 'Alan Wake' });
    await expect(alan).toContainText('Já registrada — completar dados');
    await expect(alan).toContainText('nota 8,5');
    await expect(alan).toContainText('tempo 6 h 20 min');
    await expect(alan).toContainText('com Leo, Rafa');
    await expect(alan).toContainText('Vai virar Concluído');
    await expect(
      preview.getByRole('listitem').filter({ hasText: 'Jogo Que Nao Existe Mesmo' }),
    ).toContainText('Criar como jogo manual');
    await capture(page, testInfo, 'f141-previa');
  });

  await test.step('confirmar: completa os dados, marca como Concluído e resume', async () => {
    await page.getByRole('button', { name: /^Importar \d+ conclusões$/ }).click();
    await expect(
      page.getByText(
        /Pronto: 4 conclusões: 1 jogo novo, 3 que já estavam na biblioteca agora estão Concluído, 4 com nota, 4 com tempo, 2 com parceiros\./,
      ),
    ).toBeVisible();
    await capture(page, testInfo, 'f141-resumo');
  });

  await test.step('a Biblioteca mostra os 4 Concluídos e a nota foi para "Sua avaliação"', async () => {
    await page.goto('/biblioteca?status=COMPLETED');
    await expect(page.getByText(`Alan Wake Ficticio ${tag}`).first()).toBeVisible();
    await expect(page.getByText(`Green Hell Ficticio ${tag}`).first()).toBeVisible();
    await expect(page.getByText(`Just Cause Ficticio ${tag}`).first()).toBeVisible();
    await expect(page.getByText('Jogo Que Nao Existe Mesmo').first()).toBeVisible();
    await page.goto(`/biblioteca/jogo/${owned['Green Hell Ficticio'] ?? ''}`);
    await expect(page.getByRole('combobox', { name: 'Nota', exact: true })).toHaveValue('7.5');
  });

  await test.step('reimportar de novo: nada a completar, nada duplica', async () => {
    await page.goto('/configuracoes/importar');
    await openImportSource(page, /^Planilha/);
    await page.getByLabel('Ou cole a planilha aqui (com a linha de cabeçalho)').fill(sheet);
    await page.getByRole('button', { name: 'Ler o texto colado' }).click();
    await page.getByRole('button', { name: 'Ver a prévia' }).click();
    const preview = page.getByLabel('Prévia das conclusões');
    await expect(preview.getByText('Já registrada', { exact: false })).toHaveCount(4);
    await expect(preview).not.toContainText('completar dados');
    await expect(page.getByRole('button', { name: /^Importar 0 conclusões$/ })).toBeDisabled();
    await capture(page, testInfo, 'f141-completar');
  });
});
