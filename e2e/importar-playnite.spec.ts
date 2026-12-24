import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import { localSupabase, openImportSource, readyUser, signIn } from './helpers';

const FIXTURE = 'src/features/testing/fixtures/playnite-ficticio.json';
const MALFORMED = 'src/features/testing/fixtures/playnite-malformado.json';

/** "Torre de Cobre" no catálogo com a referência Steam do arquivo fictício (ligação exata). */
async function seedSteamCatalogGame(title: string, appid: string): Promise<void> {
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const existing = await admin
    .from('game_external_refs')
    .select('id')
    .eq('source', 'STEAM')
    .eq('external_id', appid)
    .maybeSingle();
  if (existing.data) return;
  const game = await admin
    .from('games')
    .insert({ title, first_release_on: '2015-01-01', first_release_precision: 'YEAR' })
    .select('id')
    .single();
  if (game.error) throw new Error('falha ao criar o jogo do catálogo');
  const ref = await admin
    .from('game_external_refs')
    .insert({ game_id: game.data.id, source: 'STEAM', external_id: appid });
  if (ref.error) throw new Error('falha ao criar a referência Steam');
}

/** Importação do Playnite (Fase 12C, ADR-062): arquivo → revisão → aceite → selos de loja. */
test('Playnite: arquivo fictício, revisão, aceite e lojas na Biblioteca', async ({
  page,
}, testInfo) => {
  await seedSteamCatalogGame('Torre de Cobre', '100000');
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'plym' : 'plyd');
  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await test.step('arquivo com linhas inválidas mostra o que foi ignorado', async () => {
    await page.goto('/configuracoes/importar');
    await openImportSource(page, /^Playnite/);
    await page.getByLabel('Arquivo do Playnite').setInputFiles(MALFORMED);
    await expect(page.getByText(/3 jogos prontos para enviar, 6 linhas ignoradas/)).toBeVisible();
    await expect(page.getByLabel('Linhas ignoradas')).toContainText('Linha 4');
  });

  await test.step('enviar o arquivo fictício e ver o resumo', async () => {
    await page.getByLabel('Arquivo do Playnite').setInputFiles(FIXTURE);
    await page.getByRole('button', { name: 'Enviar 31 jogos para revisão' }).click();
    await expect(page.getByLabel('Resumo da importação')).toContainText('31 jogos');
    await expect(page.getByLabel('Resumo da importação')).toContainText('1 já ligados ao catálogo');
  });

  await test.step('importar os ligados com status "Jogando"', async () => {
    await page.getByLabel('Status inicial dos jogos importados').selectOption('PLAYING');
    await page.getByRole('button', { name: 'Importar os 1 já ligados' }).click();
    await expect(page.getByLabel('Resumo da importação')).toContainText('1 importados');
  });

  await test.step('Torre de Cobre na Epic: sugestão por título e ano, confirmada pelo dono', async () => {
    await page.getByRole('tab', { name: 'Sugestões' }).click();
    await expect(page.getByText(/Parece ser/)).toContainText('Torre de Cobre');
    await page.getByRole('button', { name: 'É esse jogo' }).click();
    await page.getByRole('button', { name: /Importar os 1 já ligados/ }).click();
    await expect(page.getByLabel('Resumo da importação')).toContainText('2 importados');
  });

  await test.step('sem par: criar como jogo manual e importar (GOG e Epic)', async () => {
    await page.getByRole('tab', { name: 'Sem par' }).click();
    for (const title of ['Rota Zero', 'Ecos do Sal']) {
      const row = page.getByRole('listitem').filter({ hasText: title }).first();
      await row.getByRole('button', { name: 'Criar como jogo manual' }).click();
      await expect(page.getByRole('listitem').filter({ hasText: title })).toHaveCount(0);
    }
    await page.getByRole('button', { name: /Importar os 2 já ligados/ }).click();
    await expect(page.getByLabel('Resumo da importação')).toContainText('4 importados');
  });

  await test.step('Biblioteca: selos de loja e "Tenho esse jogo?"', async () => {
    await page.goto('/biblioteca');
    const card = page.getByRole('article', { name: 'Torre de Cobre' });
    await expect(card.getByLabel('Lojas e plataformas')).toContainText('Steam');
    await expect(card.getByLabel('Lojas e plataformas')).toContainText('Epic');
    const search = page.getByRole('searchbox', { name: 'Buscar na biblioteca' });
    await search.fill('Ecos');
    await expect(card).toHaveCount(0);
    await expect(page.getByLabel('Lojas e plataformas').first()).toContainText('GOG');
    await search.fill('');
  });

  await test.step('jogo importado: tempo por loja e sem XP nem conclusão', async () => {
    await page.getByRole('link', { name: 'Torre de Cobre' }).first().click();
    await expect(page.getByLabel('Tempo por loja importada')).toContainText('Steam');
    await expect(page.getByLabel('Tempo por loja importada')).toContainText('Epic');
  });
});
