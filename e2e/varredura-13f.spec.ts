import { expect, test } from '@playwright/test';

import { capture, readyUser, seedStatsUser, signIn } from './helpers';

/**
 * Varredura de UX da Fase 13F: telas principais como usuário novo (biblioteca vazia) e como quem
 * já usa (dados de estatística). Só sob demanda: `E2E_SCREENSHOTS=1 F13_VARREDURA=1`.
 */
test.skip(
  process.env.E2E_SCREENSHOTS !== '1' || process.env.F13_VARREDURA !== '1',
  'varredura de UX só sob demanda',
);

const NOVO = [
  ['/', 'f13-n01-inicio', 'Início'],
  ['/biblioteca', 'f13-n02-biblioteca-vazia', 'Biblioteca'],
  ['/biblioteca/adicionar', 'f13-n03-adicionar', 'Adicionar jogo'],
  ['/configuracoes/importar', 'f13-n04-importar', 'Importar e conectar'],
  ['/ajuda/importar', 'f13-n05-guia-importar', 'Como importar sua biblioteca'],
  ['/configuracoes', 'f13-n06-configuracoes', 'Configurações'],
  ['/configuracoes/perfil', 'f13-n07-config-perfil', 'Meu perfil'],
  ['/perfil', 'f13-n08-perfil', null],
  ['/estatisticas', 'f13-n09-estatisticas-vazio', 'Estatísticas'],
] as const;

test('varredura como usuário novo', async ({ page }, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'vnm' : 'vnd');
  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
  for (const [path, name] of NOVO) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await capture(page, testInfo, name);
  }
});

test('varredura como quem já usa (dados de estatística)', async ({ page }, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'vom' : 'vod');
  await seedStatsUser(user.username);
  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
  for (const [path, name] of [
    ['/', 'f13-o01-inicio'],
    ['/biblioteca', 'f13-o02-biblioteca'],
    ['/estatisticas', 'f13-o03-estatisticas'],
    ['/perfil', 'f13-o04-perfil'],
  ] as const) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await capture(page, testInfo, name);
  }
});
