import { expect, test } from '@playwright/test';

import { capture, readyUser, seedPastCompletions, signIn } from './helpers';

/**
 * O passado conta (Fase 14.2C): conclusões importadas com data de dia aparecem no mapa de atividade
 * mesmo sem "incluir importados"; "jogos zerados" vira o número principal, o tempo para zerar sai
 * por mês, e cada número das conclusões abre a lista dos jogos.
 */
test('estatísticas: o passado importado aparece no mapa, por mês e nas listas', async ({
  page,
}, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'pasm' : 'pasd');
  await seedPastCompletions(user.username);
  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await test.step('mapa: janeiro tem 2 jogos zerados e fevereiro 1, sem tocar em "importados"', async () => {
    await page.goto('/estatisticas?periodo=2026&visao=atividade');
    const figure = page.getByRole('figure', { name: 'Atividade em 2026' });
    await expect(figure).toBeVisible();
    await expect(page.getByLabel('Atividade no ano')).toContainText('3');
    await expect(page.getByLabel('Atividade no ano')).toContainText('jogos zerados no ano');
    await figure.getByText('Ver como tabela').click();
    const january = figure.getByRole('row', { name: /janeiro/i });
    await expect(january).toContainText('2');
    await expect(january).toContainText('11 h');
    await capture(page, testInfo, 'f142-mapa-janeiro');
  });

  await test.step('conclusões: tempo para zerar por mês, à parte do tempo registrado', async () => {
    await page.goto('/estatisticas?periodo=2026&visao=conclusoes');
    await expect(
      page.getByRole('figure', { name: 'Tempo para zerar dos jogos concluídos no mês' }),
    ).toBeVisible();
    await capture(page, testInfo, 'f142-mes-zerados');
  });

  await test.step('cada número abre a lista dos jogos, cada um clicável', async () => {
    await page.getByRole('button', { name: /replays: ver os jogos/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Replays' });
    await expect(dialog.getByRole('link', { name: 'Just Cause 3' })).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'Alan Wake' })).toHaveCount(0);
    await capture(page, testInfo, 'f142-numero-lista');
    await dialog.getByRole('link', { name: 'Just Cause 3' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Just Cause 3' })).toBeVisible();
    const facts = page.getByLabel('Números do jogo');
    await expect(facts).toContainText('Para zerar');
    await expect(facts).toContainText('6 h 20 (1ª) · 5 h (2ª)');
  });
});
