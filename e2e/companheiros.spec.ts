import { expect, test } from '@playwright/test';

import { capture, readyUser, signIn } from './helpers';

/**
 * Salão dos Heróis (Fase 14.2A): companheiro criado no formulário de conclusão aparece no Salão,
 * com os jogos zerados juntos, e em "Com quem você mais zerou" (clicável). Companheiro novo na
 * segunda conclusão reaproveita o cadastro (nome sem diferenciar caixa e acento).
 */
test('companheiros: criar no formulário, ver no Salão e nas estatísticas', async ({
  page,
}, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'salm' : 'sald');
  const first = `Brick ${user.username.slice(-4)}`;
  const second = `Marvel ${user.username.slice(-4)}`;
  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  const concluir = async (title: string, who: string, creating: boolean) => {
    await page.goto('/biblioteca/adicionar');
    await page.getByLabel('Buscar jogo').fill('nao existe zzz');
    await page.getByRole('button', { name: 'Não encontrei — cadastrar manualmente' }).click();
    await page.getByLabel('Título').fill(title);
    await page.getByRole('button', { name: 'Cadastrar e adicionar' }).click();
    await page.getByRole('link', { name: title }).first().click();
    await page.getByRole('tab', { name: 'Conclusões' }).click();
    await page.getByRole('button', { name: 'Registrar conclusão' }).click();
    const dialog = page.getByRole('dialog', { name: 'Registrar conclusão' });
    await dialog.getByLabel('Com quem? (opcional)').fill(who);
    if (creating) {
      await capture(page, testInfo, 'f142-seletor');
      await dialog
        .getByRole('button', { name: new RegExp(`\\+ Novo companheiro “${who}”`) })
        .click();
    } else {
      await dialog.getByRole('button', { name: 'Adicionar', exact: true }).first().click();
    }
    await expect(dialog.getByRole('list', { name: 'Participantes' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Registrar conclusão' }).click();
    await expect(dialog).toBeHidden();
    // Só navega depois de gravar (o diálogo fecha antes do servidor responder).
    await expect(page.getByText('Conclusão salva.')).toBeVisible();
  };

  await test.step('primeiro jogo: cria o companheiro ali mesmo', async () => {
    await concluir(first, 'Sônia', true);
  });

  await test.step('segundo jogo: o nome sem acento reaproveita o cadastro', async () => {
    await concluir(second, 'sonia', false);
  });

  await test.step('Salão dos Heróis lista o companheiro com 2 jogos', async () => {
    await page.goto('/companheiros');
    const list = page.getByRole('list', { name: 'Companheiros' });
    await expect(list.getByRole('listitem')).toHaveCount(1);
    await expect(list).toContainText('2 jogos · 2 conclusões');
    const featured = page.getByRole('region', { name: 'Herói em destaque' });
    await expect(featured).toContainText('Sônia');
    if (testInfo.project.name !== 'mobile') {
      // O texto já ficou espremido numa coluna estreita, com o bloco no dobro da altura (26/12).
      expect((await featured.boundingBox())?.height).toBeLessThan(620);
    }
    await capture(page, testInfo, 'f142-salao');
    await capture(page, testInfo, 'f144-salao');
    await list.getByRole('link', { name: 'Sônia' }).click();
    const games = page.getByRole('list', { name: 'Jogos com este companheiro' });
    await expect(games.getByRole('link', { name: first })).toBeVisible();
    await expect(games.getByRole('link', { name: second })).toBeVisible();
    await capture(page, testInfo, 'f144-heroi');
  });

  await test.step('estatísticas: "Com quem você mais zerou" abre o companheiro', async () => {
    await page.goto('/estatisticas?visao=conclusoes');
    const link = page.getByRole('list', { name: 'Com quem você mais zerou' }).getByRole('link', {
      name: 'Sônia',
    });
    await link.click();
    await expect(page).toHaveURL(/\/companheiros\//);
    await expect(page.getByRole('heading', { level: 1, name: 'Sônia' })).toBeVisible();
  });
});
