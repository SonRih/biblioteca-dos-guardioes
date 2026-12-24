import { expect, test } from '@playwright/test';

import { readyUser, signIn } from './helpers';

/**
 * Jornada ponta a ponta contra o Supabase local: registrar sessão pela Missão
 * atual → aparece na Jornada; concluir com data parcial → aparece em
 * Conclusões; rejogar → concluir de novo → 2ª conclusão (replay).
 */
test('jornada: sessão, conclusão com data parcial e replay', async ({ page }, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'jorm' : 'jord');
  const title = `Ilha Verde ${user.username.slice(-4)}`;

  await test.step('cadastrar e definir como missão atual', async () => {
    await signIn(page, user);
    await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
    await page.goto('/biblioteca/adicionar');
    await page.getByLabel('Buscar jogo').fill('nao existe zzz');
    await page.getByRole('button', { name: 'Não encontrei — cadastrar manualmente' }).click();
    await page.getByLabel('Título').fill(title);
    await page.getByRole('button', { name: 'Cadastrar e adicionar' }).click();
    await page.getByRole('button', { name: `Ações de ${title}` }).click();
    await page.getByRole('button', { name: 'Definir como jogo principal' }).click();
    await expect(page.getByText(`${title} é sua missão atual.`)).toBeVisible();
  });

  await test.step('registrar sessão pela Missão atual', async () => {
    await page.getByRole('link', { name: 'Início' }).first().click();
    await page.getByRole('button', { name: `Registrar sessão de ${title}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Registrar sessão' });
    await dialog.getByRole('textbox', { name: 'Horas' }).fill('2');
    await dialog.getByRole('textbox', { name: 'Minutos' }).fill('15');
    await dialog.getByLabel('Nota curta (opcional)').fill('Construí o abrigo.');
    await dialog.getByRole('button', { name: 'Registrar' }).click();
    await expect(page.getByText(`Sessão de ${title} registrada.`)).toBeVisible();
  });

  await test.step('a sessão aparece na Jornada', async () => {
    await page.getByRole('link', { name: title }).first().click();
    await page.getByRole('tab', { name: 'Jornada' }).click();
    await expect(page.getByText('Construí o abrigo.')).toBeVisible();
    await expect(page.getByText(/Jogou 2 h 15 min/)).toBeVisible();
  });

  await test.step('concluir com data parcial (só o ano)', async () => {
    await page.getByRole('tab', { name: 'Conclusões' }).click();
    await page.getByRole('button', { name: 'Registrar conclusão' }).click();
    const dialog = page.getByRole('dialog', { name: 'Registrar conclusão' });
    await dialog.getByText('Ano', { exact: true }).first().click();
    await dialog.getByRole('textbox', { name: 'Ano' }).fill('2019');
    await dialog.getByRole('button', { name: 'Registrar conclusão' }).click();
    await expect(page.getByRole('heading', { name: '1ª conclusão' })).toBeVisible();
    await expect(page.getByText('só o ano')).toBeVisible();
    await expect(page.getByText('Concluído 1 vez.')).toBeVisible();
  });

  await test.step('rejogar e concluir de novo, em co-op com alguém', async () => {
    await page.getByRole('button', { name: 'Mudar status e destaque' }).click();
    await page.getByRole('button', { name: 'Rejogar' }).click();
    await expect(page.getByText('Rejogando')).toBeVisible();

    await page.getByRole('button', { name: 'Registrar conclusão' }).click();
    const dialog = page.getByRole('dialog', { name: 'Registrar conclusão' });
    await dialog.getByText('Co-op online', { exact: true }).click();
    await dialog.getByLabel('Com quem? (opcional)').fill('Bruno');
    await dialog.getByRole('button', { name: 'Adicionar' }).click();
    await dialog.getByRole('button', { name: 'Registrar conclusão' }).click();
    await expect(page.getByRole('heading', { name: '2ª — replay' })).toBeVisible();
    await expect(page.getByText('Com Bruno')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Concluído 2 vezes.')).toBeVisible();

    await page.getByRole('tab', { name: 'Jornada' }).click();
    await expect(page.getByText('2ª — replay')).toBeVisible();
  });

  await test.step('aparece nos Zerados como "Zerado 2×"', async () => {
    await page.goto('/zerados');
    // Compacta é o padrão (14.4A): o selo diz "2×" e o co-op vira ícone com rótulo.
    const compact = page.getByRole('article', { name: title });
    await expect(compact.getByText('2×', { exact: true })).toBeVisible();
    await expect(compact.getByRole('img', { name: 'Co-op online' })).toBeVisible();

    // No celular, a exibição fica com os filtros.
    const filters = page.getByRole('button', { name: /^Filtros/ });
    if (await filters.isVisible()) await filters.click();
    await page.getByRole('button', { name: 'Detalhada' }).click();
    const card = page.getByRole('article', { name: title });
    await expect(card.getByText('Zerado 2×')).toBeVisible();
    // Primeira conclusão só com o ano (data parcial respeitada).
    await expect(card.getByText('2019', { exact: true })).toBeVisible();
    await expect(card.getByText('Co-op online')).toBeVisible();
  });

  await test.step('o detalhe no Hall mostra a linha do tempo com o replay', async () => {
    await page.getByRole('article', { name: title }).getByRole('link', { name: title }).click();
    const timeline = page.getByRole('list', { name: 'Linha do tempo das conclusões' });
    await expect(timeline.getByRole('article', { name: '1ª conclusão' })).toBeVisible();
    await expect(timeline.getByRole('article', { name: '2ª — replay' })).toBeVisible();
  });
});
