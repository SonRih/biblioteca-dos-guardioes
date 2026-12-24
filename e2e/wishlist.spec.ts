import { expect, test } from '@playwright/test';

import { readyUser, signIn } from './helpers';

const COVER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN89+5dPQAJYwPJ8Q5ZbAAAAABJRU5ErkJggg==',
  'base64',
);

/**
 * Wishlist ponta a ponta (IGDB simulado, como no E2E do catálogo): adicionar
 * pelo IGDB → faixa e preço atual dentro dela → selo "Na sua faixa!" →
 * "Comprei" → o jogo entra na biblioteca e o item fica em Comprados.
 */
test('wishlist: IGDB, faixa, selo e Comprei', async ({ page }, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'wishm' : 'wishd');
  const id = 900_000_000 + Math.floor(Math.random() * 99_999_999);
  const title = `Teste E2E ${String(id)}`;
  await page.route('https://images.igdb.com/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'image/png', body: COVER });
  });

  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await test.step('adicionar pelo IGDB com faixa e preço atual', async () => {
    await page.goto('/wishlist/adicionar');
    await page.getByLabel('Buscar jogo').fill(title);
    await page.getByRole('button', { name: `Adicionar ${title} (2024) do IGDB` }).click();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await page.getByLabel('Mínimo (R$)').fill('15');
    await page.getByLabel('Máximo (R$)').fill('20');
    await page.getByText('Sem preço automático? Anotar o preço atual à mão').click();
    await page.getByLabel('Preço atual (R$)').fill('18,90');
    await page.getByRole('button', { name: 'Adicionar à wishlist' }).click();
    await expect(page.getByText(`${title} está na sua wishlist.`)).toBeVisible();
  });

  await test.step('o selo "Na sua faixa!" aparece', async () => {
    const card = page.getByRole('article', { name: title });
    await expect(card.getByText('✓ Na sua faixa!')).toBeVisible();
    await expect(card).toContainText('18,90');
  });

  await test.step('Comprei: o jogo vai para a biblioteca', async () => {
    await page
      .getByRole('article', { name: title })
      .getByRole('button', { name: 'Comprei' })
      .click();
    const dialog = page.getByRole('dialog', { name: `Comprei ${title}` });
    await dialog.getByLabel('Quanto pagou (R$, opcional)').fill('17,50');
    await dialog.getByRole('button', { name: 'Mandar para a biblioteca' }).click();
    await expect(page.getByText(`${title} foi para a sua biblioteca.`)).toBeVisible();
    await expect(page.getByRole('region', { name: 'Comprados' })).toContainText('17,50');
    await page.goto('/biblioteca');
    await expect(page.getByRole('article', { name: title })).toBeVisible();
  });

  // Fase 8.5C (ADR-053): "Comprei" com preço vira a compra da cópia.
  await test.step('a página do jogo mostra o custo por hora', async () => {
    await page.getByRole('article', { name: title }).getByRole('link', { name: title }).click();
    const purchases = page.getByRole('region', { name: 'Compras' });
    await expect(purchases).toContainText(/Você pagou R\$\s17,50/);
    await expect(purchases).toContainText('pouco tempo jogado');
    await page.getByRole('button', { name: 'Registrar sessão' }).click();
    const dialog = page.getByRole('dialog', { name: 'Registrar sessão' });
    await dialog.getByRole('textbox', { name: 'Horas' }).fill('2');
    await dialog.getByRole('button', { name: 'Registrar' }).click();
    await expect(purchases).toContainText(/Você pagou R\$\s17,50 · 2 h · R\$\s8,75\/h/);
  });

  await test.step('as Estatísticas mostram o ranking', async () => {
    await page.goto('/estatisticas?visao=custo&periodo=vida');
    await expect(page.getByRole('list', { name: 'Valeram cada centavo' })).toContainText(title);
    await expect(page.getByLabel('Gasto e custo por hora')).toContainText(/R\$\s8,75\/h/);
  });

  // Fase 11C: "Tenho esse jogo?" e aviso de repetido.
  await test.step('"Tenho esse jogo?" acha o jogo na biblioteca', async () => {
    await page.goto('/biblioteca');
    const search = page.getByRole('region', { name: 'Tenho esse jogo?' });
    await search.getByRole('searchbox').fill(title);
    await expect(search.getByRole('list', { name: 'Onde está' })).toContainText(title);
    await search.getByRole('searchbox').fill('jogo-que-nao-existe-xyz');
    await expect(search).toContainText('Você não tem');
  });

  await test.step('wishlist de um jogo que já tenho mostra o aviso', async () => {
    await page.goto('/wishlist/adicionar');
    await page.getByLabel('Buscar jogo').fill(title);
    await page.getByRole('button', { name: `Adicionar ${title}`, exact: true }).click();
    await expect(page.getByText(/Você já tem este jogo/)).toBeVisible();
    await page.getByRole('button', { name: 'Adicionar mesmo assim' }).click();
    await expect(page.getByLabel('Máximo (R$)')).toBeVisible();
  });
});
