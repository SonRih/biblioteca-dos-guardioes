import { expect, test } from '@playwright/test';

import { capture, readyUser, seedCatalogGame, signIn } from './helpers';

/**
 * Núcleo da biblioteca ponta a ponta contra o Supabase local:
 * cadastrar jogo manual → aparece na biblioteca → vira o jogo principal →
 * aparece no Início → pausa "Aguardando o grupo" → conclui.
 */
test('jogo manual: biblioteca, missão atual, pausa e conclusão', async ({ page }, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'bibm' : 'bibd');
  const title = `Jogo da Squad ${user.username.slice(-4)}`;
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && /Content Security Policy/i.test(message.text())) {
      errors.push(message.text());
    }
  });

  await test.step('entrar e ver a biblioteca vazia', async () => {
    await signIn(page, user);
    await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
    await expect(page.getByText('Qual é a missão de agora?')).toBeVisible();
    await page.goto('/biblioteca');
    await expect(page.getByText('Sua estante está esperando')).toBeVisible();
  });

  await test.step('cadastrar manualmente', async () => {
    await page.getByRole('link', { name: 'Adicionar jogo' }).first().click();
    await page.getByLabel('Buscar jogo').fill(title);
    await expect(page.getByText(`Nada encontrado para “${title}”.`)).toBeVisible();
    await page.getByRole('button', { name: 'Não encontrei — cadastrar manualmente' }).click();
    await page.getByLabel('Título').fill(title);
    await page.getByLabel('Ano de lançamento (opcional)').fill('2024');
    await page.getByRole('button', { name: 'Cadastrar e adicionar' }).click();
    await expect(page.getByText(`${title} entrou na sua biblioteca.`)).toBeVisible();
    await expect(page.getByRole('article', { name: title })).toBeVisible();
    await expect(page.getByRole('article', { name: title }).getByText('Na fila')).toBeVisible();
  });

  await test.step('definir como jogo principal', async () => {
    await page.getByRole('button', { name: `Ações de ${title}` }).click();
    await page.getByRole('button', { name: 'Definir como jogo principal' }).click();
    await expect(page.getByText(`${title} é sua missão atual.`)).toBeVisible();
    await page.getByRole('link', { name: 'Início' }).first().click();
    await expect(page.getByRole('article', { name: `Jogo principal: ${title}` })).toBeVisible();
  });

  await test.step('pausar aguardando o grupo', async () => {
    await page.goto('/biblioteca');
    await page.getByRole('button', { name: `Ações de ${title}` }).click();
    await page.getByRole('button', { name: 'Pausar…' }).click();
    await page.getByText('Aguardando o grupo', { exact: true }).click();
    await page.getByRole('button', { name: 'Pausar', exact: true }).click();
    const card = page.getByRole('article', { name: title });
    await expect(card.getByText('Pausado · Aguardando o grupo')).toBeVisible();
    // O banco guardou: recarregar mantém.
    await page.reload();
    await expect(card.getByText('Pausado · Aguardando o grupo')).toBeVisible();
  });

  await test.step('concluir', async () => {
    await page.getByRole('button', { name: `Ações de ${title}` }).click();
    await page.getByRole('button', { name: 'Concluir…' }).click();
    await page.getByText('Ano', { exact: true }).click();
    await page.getByRole('textbox', { name: 'Ano' }).fill('2026');
    await page.getByRole('button', { name: 'Registrar conclusão' }).click();
    await expect(page.getByText(`${title} concluído. Parabéns!`)).toBeVisible();
    const card = page.getByRole('article', { name: title });
    await expect(card.getByText('Zerado em 2026')).toBeVisible();
    await page.getByRole('button', { name: 'Concluído 1' }).click();
    await expect(page).toHaveURL(/status=COMPLETED/);
    await capture(page, testInfo, '20-biblioteca-fluxo');
  });

  expect(errors).toEqual([]);
});

/**
 * Página do jogo contra o banco de verdade: total manual, nota privada,
 * vínculo do jogo manual ao catálogo e reversão.
 */
test('página do jogo: tempo, nota privada e vínculo com o catálogo', async ({ page }, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'jogm' : 'jogd');
  const title = `Expedição ${user.username.slice(-4)}`;
  await seedCatalogGame(title);

  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
  await page.goto('/biblioteca/adicionar');
  await page.getByLabel('Buscar jogo').fill('nao existe zzz');
  await page.getByRole('button', { name: 'Não encontrei — cadastrar manualmente' }).click();
  await page.getByLabel('Título').fill(`${title} (manual)`);
  await page.getByRole('button', { name: 'Cadastrar e adicionar' }).click();
  await page.getByRole('link', { name: `${title} (manual)` }).click();
  await expect(page.getByRole('heading', { level: 1, name: `${title} (manual)` })).toBeVisible();
  await expect(page.getByText('Cadastrado por você')).toBeVisible();

  await test.step('declarar o total jogado', async () => {
    await page.getByRole('button', { name: 'Declarar total jogado' }).click();
    await page.getByLabel('Horas').fill('12');
    await page.getByRole('button', { name: 'Salvar total' }).click();
    await expect(page.getByLabel('Total: 12 h')).toBeVisible();
  });

  await test.step('nota privada', async () => {
    const notes = page.getByRole('region', { name: 'Notas privadas' });
    await expect(notes.getByText('Só você vê')).toBeVisible();
    await notes.getByRole('button', { name: 'Escrever nota' }).click();
    await notes.getByLabel('Texto das notas privadas').fill('Combinei de terminar com o Leo.');
    await notes.getByRole('button', { name: 'Guardar nota' }).click();
    await expect(page.getByText('Nota guardada. Só você vê.')).toBeVisible();
    await page.reload();
    await expect(page.getByRole('region', { name: 'Notas privadas' })).toContainText(
      'Combinei de terminar com o Leo.',
    );
    await capture(page, testInfo, '21-pagina-do-jogo');
  });

  await test.step('a Biblioteca avisa dos jogos cadastrados à mão', async () => {
    await page.goto('/biblioteca');
    await expect(
      page.getByText(/jogo cadastrado à mão pode ter capa e dados oficiais/),
    ).toBeVisible();
    await capture(page, testInfo, 'f141-aviso-biblioteca');
    await page
      .getByRole('link', { name: `${title} (manual)` })
      .first()
      .click();
  });

  await test.step('vincular ao catálogo e desfazer', async () => {
    // O campo já abre com o título do jogo manual; troca pelo título oficial do catálogo.
    await expect(page.getByLabel('Buscar no catálogo e no IGDB')).toHaveValue(`${title} (manual)`);
    await page.getByLabel('Buscar no catálogo e no IGDB').fill(title);
    await expect(page.getByRole('list', { name: 'Catálogo' })).toBeVisible();
    await capture(page, testInfo, 'f141-vincular');
    await page
      .getByRole('list', { name: 'Catálogo' })
      .getByRole('button', { name: `Vincular ${title}` })
      .click();
    await page.getByRole('dialog').getByRole('button', { name: 'Vincular' }).click();
    await expect(page.getByText('Jogo vinculado ao catálogo.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
    await expect(page.getByLabel('Total: 12 h')).toBeVisible();

    await page.getByRole('button', { name: 'Desfazer vínculo…' }).click();
    await page.getByRole('button', { name: 'Sim, desfazer' }).click();
    await expect(page.getByText('Vínculo desfeito. O jogo de antes voltou.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: `${title} (manual)` })).toBeVisible();
  });
});
