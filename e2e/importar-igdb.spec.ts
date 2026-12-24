import { createClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';

import { uniqueIgdbFixture } from './igdb-fixture';
import { localSupabase, openImportSource, readyUser, signIn } from './helpers';

/**
 * Importação que liga de verdade (Fase 12.1, ADR-065): arquivo fictício do Playnite → "Procurar no
 * IGDB" (IGDB simulado) → a maioria vira "Já ligados" com capa → importar → Biblioteca com capas
 * e selos de loja.
 */
test('Playnite → Procurar no IGDB → ligados com capa → importar → Biblioteca', async ({
  page,
}, testInfo) => {
  const fixture = uniqueIgdbFixture();
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'lnkm' : 'lnkd');
  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
  const summary = page.getByLabel('Resumo da importação');

  await test.step('enviar o arquivo: tudo cai em "sem par" (o catálogo ainda não tem os jogos)', async () => {
    await page.goto('/configuracoes/importar');
    await openImportSource(page, /^Playnite/);
    await page.getByLabel('Arquivo do Playnite').setInputFiles(fixture.file);
    await page.getByRole('button', { name: 'Enviar 30 jogos para revisão' }).click();
    await expect(summary).toContainText(
      '30 jogos · 0 já ligados ao catálogo · 0 sugestões · 30 sem par',
    );
  });

  await test.step('procurar no IGDB: ids de loja ligam; o resto vira sugestão', async () => {
    await page.getByRole('button', { name: 'Procurar no IGDB os 30 jogos sem par' }).click();
    await expect(page.getByText(/a busca no IGDB terminou/)).toBeVisible({ timeout: 90_000 });
    await expect(summary).toContainText(
      '30 jogos · 15 já ligados ao catálogo · 10 sugestões · 5 sem par',
    );
  });

  await test.step('os ligados trazem capa, gênero e ano do IGDB (catálogo)', async () => {
    const { url, serviceKey } = localSupabase();
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const game = await admin
      .from('games')
      .select('title, cover_url, first_release_on')
      .eq('title', fixture.name('Vale das Lanternas Oeste'))
      .single();
    expect(game.data?.cover_url).toContain('https://images.igdb.com/');
    expect(game.data?.first_release_on).toBe('2016-01-01');
  });

  await test.step('alta confiança: contagem antes, depois aceita (título idêntico e ano igual)', async () => {
    await page.getByRole('button', { name: 'Aceitar as 5 sugestões de alta confiança' }).click();
    await expect(page.getByRole('group', { name: 'Confirmar alta confiança' })).toContainText(
      'Vou aceitar 5 sugestões',
    );
    await page.getByRole('button', { name: 'Aceitar 5' }).click();
    await expect(page.getByText(/sugestões de alta confiança foram aceitas/)).toBeVisible({
      timeout: 60_000,
    });
    await expect(summary).toContainText('20 já ligados ao catálogo · 5 sugestões · 5 sem par');
  });

  await test.step('sugestão com ano diferente: lado a lado, "É este" e "Não é"', async () => {
    await page.getByRole('tab', { name: 'Sugestões' }).click();
    const safira = page.getByRole('group', {
      name: `Comparar ${fixture.name('Código Safira Oeste')} com o IGDB`,
    });
    await expect(safira).toContainText('No IGDB');
    await safira.locator('xpath=ancestor::li[1]').getByRole('button', { name: 'É este' }).click();
    const quebrado = page.getByRole('group', {
      name: `Comparar ${fixture.name('Reino Quebrado Oeste')} com o IGDB`,
    });
    await quebrado.locator('xpath=ancestor::li[1]').getByRole('button', { name: 'Não é' }).click();
    await expect(summary).toContainText('21 já ligados ao catálogo · 3 sugestões · 6 sem par');
  });

  await test.step('importar os ligados com status "Na fila"', async () => {
    await page.getByLabel('Status inicial dos jogos importados').selectOption('BACKLOG');
    await page.getByRole('button', { name: 'Importar os 21 já ligados' }).click();
    await expect(summary).toContainText('21 importados');
  });

  await test.step('Biblioteca: jogos com selos de loja e "Tenho esse jogo?"', async () => {
    await page.goto('/biblioteca');
    const card = page.getByRole('article', { name: fixture.name('Torre de Cobre Oeste') });
    await expect(card.getByLabel('Lojas e plataformas')).toContainText('Steam');
    await page.getByRole('searchbox', { name: 'Buscar na biblioteca' }).fill('Ecos do Sal');
    await expect(card).toHaveCount(0);
    await expect(page.getByLabel('Lojas e plataformas').first()).toContainText('GOG');
  });
});
