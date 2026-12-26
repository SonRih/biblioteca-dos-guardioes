import { expect, test } from '@playwright/test';

import { capture, readyUser, signIn } from './helpers';

/** PNG 1×1: as capas do IGDB são servidas pelo teste, sem depender da internet. */
const COVER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN89+5dPQAJYwPJ8Q5ZbAAAAABJRU5ErkJggg==',
  'base64',
);

/**
 * Busca com o IGDB ponta a ponta: as Edge Functions falam com o IGDB simulado
 * (supabase/functions/tests/fake-igdb.ts, respostas reais gravadas).
 * Buscar → escolher do IGDB → adicionar → aparece na biblioteca com capa.
 */
test('busca no IGDB: importa e aparece na biblioteca com capa', async ({ page }, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'igdbm' : 'igdbd');
  // Jogo sintético do IGDB simulado, novo a cada execução: ainda não está no catálogo.
  const id = 900_000_000 + Math.floor(Math.random() * 99_999_999);
  const game = {
    term: `Teste E2E ${String(id)}`,
    button: `Adicionar Teste E2E ${String(id)} (2024) do IGDB`,
    title: `Teste E2E ${String(id)}`,
  };
  const cdnRequests: string[] = [];
  await page.route('https://images.igdb.com/**', async (route) => {
    cdnRequests.push(route.request().url());
    await route.fulfill({ status: 200, contentType: 'image/png', body: COVER });
  });
  const cspErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && /Content Security Policy/i.test(message.text())) {
      cspErrors.push(message.text());
    }
  });

  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
  await page.goto('/biblioteca/adicionar');

  await test.step('buscar e ver o grupo do IGDB', async () => {
    await page.getByLabel('Buscar jogo').fill(game.term);
    const igdb = page.getByRole('list', { name: 'Do IGDB' });
    await expect(igdb.getByRole('button', { name: game.button })).toBeVisible();
    await expect(page.getByRole('link', { name: 'IGDB.com' }).first()).toBeVisible();
  });

  await test.step('escolher do IGDB e adicionar', async () => {
    await page.getByRole('button', { name: game.button }).click();
    await expect(page.getByRole('heading', { name: game.title })).toBeVisible();
    await page.getByRole('button', { name: 'Adicionar à biblioteca' }).click();
    await expect(page.getByText(`${game.title} entrou na sua biblioteca.`)).toBeVisible();
  });

  await test.step('aparece na biblioteca com a capa do IGDB', async () => {
    const card = page.getByRole('article', { name: game.title });
    await expect(card).toBeVisible();
    // A capa do cartão fica num link decorativo (aria-hidden): localizar pelo alt.
    const cover = card.locator(`img[alt="Capa de ${game.title}"]`);
    await expect(cover).toHaveAttribute(
      'src',
      /^https:\/\/images\.igdb\.com\/igdb\/image\/upload\/t_cover_big_2x\/[a-z0-9]+\.jpg$/,
    );
    await expect(cover).toHaveJSProperty('complete', true);
    expect(cdnRequests.some((url) => url.includes('/t_cover_big_2x/'))).toBe(true);
  });

  await test.step('a página do jogo atribui os dados ao IGDB', async () => {
    await page.getByRole('article', { name: game.title }).getByRole('link').first().click();
    await expect(page.getByRole('heading', { level: 1, name: game.title })).toBeVisible();
    await expect(page.getByRole('link', { name: 'IGDB.com' })).toHaveAttribute(
      'href',
      /^https:\/\/www\.igdb\.com\/games\//,
    );
  });

  expect(cspErrors).toEqual([]);
});

/**
 * Vincular um jogo manual ao IGDB (Fase 14.1B): o campo abre com o título, o resultado vem do IGDB
 * simulado, o vínculo importa o jogo e funde. A capa aparece e a conclusão continua lá.
 */
test('jogo manual: vincular pelo IGDB traz a capa e mantém a conclusão', async ({
  page,
}, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'vigm' : 'vigd');
  const id = 900_000_000 + Math.floor(Math.random() * 99_999_999);
  const title = `Teste E2E ${String(id)}`;
  await page.route('https://images.igdb.com/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'image/png', body: COVER });
  });

  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await test.step('cadastrar à mão e concluir', async () => {
    await page.goto('/biblioteca/adicionar');
    await page.getByLabel('Buscar jogo').fill('nao existe zzz');
    await page.getByRole('button', { name: 'Não encontrei — cadastrar manualmente' }).click();
    await page.getByLabel('Título').fill(title);
    await page.getByLabel('Ano de lançamento (opcional)').fill('2024');
    await page.getByRole('button', { name: 'Cadastrar e adicionar' }).click();
    await expect(page.getByText(`${title} entrou na sua biblioteca.`)).toBeVisible();
    await page.getByRole('button', { name: `Ações de ${title}` }).click();
    await page.getByRole('button', { name: 'Concluir…' }).click();
    await page.getByText('Ano', { exact: true }).click();
    await page.getByRole('textbox', { name: 'Ano' }).fill('2026');
    await page.getByRole('button', { name: 'Registrar conclusão' }).click();
    await expect(page.getByText(`${title} concluído. Parabéns!`)).toBeVisible();
  });

  await test.step('aviso da Biblioteca lembra do jogo manual', async () => {
    await expect(
      page.getByText(/jogo cadastrado à mão pode ter capa e dados oficiais/),
    ).toBeVisible();
  });

  await test.step('vincular pelo resultado do IGDB', async () => {
    await page.getByRole('article', { name: title }).getByRole('link').first().click();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    // Com sugestão automática, "Não é nenhum desses" abre a busca no topo (14.5).
    await expect(
      page.getByRole('heading', {
        name: /^(Procurar no IGDB|Encontramos este jogo no IGDB — vincular\?)$/,
      }),
    ).toBeVisible();
    const notThese = page.getByRole('button', { name: 'Não é nenhum desses' });
    if (await notThese.isVisible()) {
      await notThese.click();
    }
    await expect(page.getByLabel('Buscar no catálogo e no IGDB')).toHaveValue(title);
    const igdb = page.getByRole('list', { name: 'Do IGDB' });
    await capture(page, testInfo, 'f141-vincular-igdb');
    await igdb
      .getByRole('button', { name: /^Vincular .* do IGDB$/ })
      .first()
      .click();
    await page.getByRole('dialog').getByRole('button', { name: 'Vincular', exact: true }).click();
    await expect(
      page.getByText('Jogo vinculado ao IGDB. Dá para desfazer aqui mesmo.'),
    ).toBeVisible();
  });

  await test.step('capa aparece e a conclusão continua', async () => {
    await page.goto('/biblioteca');
    const card = page.getByRole('article', { name: title });
    await expect(card.getByText('Zerado em 2026')).toBeVisible();
    await expect(card.locator(`img[alt="Capa de ${title}"]`)).toHaveAttribute(
      'src',
      /^https:\/\/images\.igdb\.com\//,
    );
  });
});
