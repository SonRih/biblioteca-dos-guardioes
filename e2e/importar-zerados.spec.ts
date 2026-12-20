import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import { openImportSource, readyUser, signIn } from './helpers';

const CSV = readFileSync('src/features/testing/fixtures/zerados-ficticio.csv', 'utf-8');

/** Planilha de zerados (Fase 12D, ADR-063): mapeamento, prévia, confirmação, Zerados atualizado e sem XP. */
test('CSV de zerados: prévia linha a linha, importar, reimportar sem duplicar e desfazer', async ({
  page,
}, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'zerm' : 'zerd');
  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await test.step('colar a planilha e conferir o mapeamento sugerido', async () => {
    await page.goto('/configuracoes/importar');
    await openImportSource(page, /^Planilha/);
    await page.getByLabel('Ou cole a planilha aqui (com a linha de cabeçalho)').fill(CSV);
    await page.getByRole('button', { name: 'Ler o texto colado' }).click();
    await expect(page.getByText('10 linhas lidas')).toBeVisible();
    await expect(page.getByRole('combobox').first()).toHaveValue('0');
  });

  await test.step('prévia: linhas com problema ficam de fora', async () => {
    await page.getByRole('button', { name: 'Ver a prévia' }).click();
    await expect(page.getByLabel('Linhas com problema')).toContainText(
      'Linha 7: data não reconhecida',
    );
    await expect(page.getByLabel('Linhas com problema')).toContainText(
      'Linha 8: nota fora de 1 a 10',
    );
    await expect(page.getByLabel('Linhas com problema')).toContainText('Linha 9: sem nome de jogo');
    const preview = page.getByLabel('Prévia das conclusões');
    await expect(preview).toContainText('15/03/2023');
    await expect(preview).toContainText('05/2022');
    await expect(preview).toContainText('sem data');
    await expect(preview.getByText('Não encontrado').first()).toBeVisible();
  });

  await test.step('confirmar: jogos novos entram como Concluído', async () => {
    // A linha 11 repete a 2 (mesmo jogo e data): fica de fora já na prévia (14.3A).
    await expect(page.getByLabel('Linhas repetidas')).toContainText('Linha 11: igual à linha 2');
    await page.getByRole('button', { name: /^Importar 6 conclusões$/ }).click();
    await expect(page.getByText(/Pronto: 6 conclusões: 6 jogos novos, 5 com nota/)).toBeVisible();
    await page.goto('/zerados');
    await expect(page.getByText('Farol de Vidro').first()).toBeVisible();
    await expect(page.getByText('Código Safira').first()).toBeVisible();
  });

  await test.step('reimportar a mesma planilha não duplica', async () => {
    await page.goto('/configuracoes/importar');
    await openImportSource(page, /^Planilha/);
    await page.getByLabel('Ou cole a planilha aqui (com a linha de cabeçalho)').fill(CSV);
    await page.getByRole('button', { name: 'Ler o texto colado' }).click();
    await page.getByRole('button', { name: 'Ver a prévia' }).click();
    const preview = page.getByLabel('Prévia das conclusões');
    await expect(preview.getByText('Já registrada')).toHaveCount(6);
    await expect(page.getByRole('button', { name: /^Importar 0 conclusões$/ })).toBeDisabled();
  });

  await test.step('desfazer a importação', async () => {
    await page.getByRole('button', { name: 'Desfazer a última importação' }).click();
    await expect(page.getByText(/Desfeito: 6 jogos/)).toBeVisible();
    await page.goto('/zerados');
    await expect(page.getByText('Farol de Vidro')).toHaveCount(0);
  });
});
