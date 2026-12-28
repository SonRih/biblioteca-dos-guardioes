import { expect, test } from '@playwright/test';

import { capture, confirmationLink, makeAvatarPng, newUser, seedTrash } from './helpers';

/**
 * Jornada de conta ponta a ponta contra o Supabase local:
 * landing → cadastro → confirmação (Mailpit) → onboarding → perfil →
 * configurações → perfil público como visitante → sair → entrar de novo.
 */
test('cadastro, onboarding, perfil e perfil público', async ({ page, browser }, testInfo) => {
  const user = newUser(testInfo.project.name === 'mobile' ? 'mob' : 'desk');
  const errors: string[] = [];
  page.on('console', (message) => {
    // CSP bloqueando algo aparece como erro de console: falha o teste.
    if (message.type() === 'error' && /Content Security Policy/i.test(message.text())) {
      errors.push(message.text());
    }
  });

  await test.step('landing', async () => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Sua jornada nos jogos, guardada e contada por você.',
      }),
    ).toBeVisible();
    await capture(page, testInfo, '01-landing');
  });

  await test.step('entrar e cadastrar', async () => {
    await page.getByRole('link', { name: 'Já tenho conta' }).click();
    await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
    await capture(page, testInfo, '02-entrar');
    await page.getByRole('link', { name: 'Criar conta' }).last().click();
    await expect(page.getByRole('heading', { name: 'Criar conta' })).toBeVisible();
    await page.getByLabel('Nome de usuário').fill(user.username);
    await page.getByLabel('Nome de exibição').fill(user.displayName);
    await page.getByLabel('E-mail').fill(user.email);
    await page.getByLabel('Senha', { exact: true }).fill(user.password);
    await page.getByLabel('Confirme a senha').fill(user.password);
    await capture(page, testInfo, '03-cadastrar');
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page.getByRole('heading', { name: 'Confira seu e-mail' })).toBeVisible();
  });

  await test.step('confirmação pelo e-mail e onboarding', async () => {
    await page.goto(await confirmationLink(user.email));
    await expect(page.getByRole('heading', { name: 'Boas-vindas à sua biblioteca' })).toBeVisible();
    await expect(page.getByLabel('Nome de usuário')).toHaveValue(user.username);
    await capture(page, testInfo, '04-onboarding-identidade');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByRole('heading', { name: 'Quem pode ver o quê' })).toBeVisible();
    await expect(
      page
        .getByRole('radiogroup', { name: 'Sua biblioteca' })
        .getByRole('radio', { name: 'Amigos' }),
    ).toBeChecked();
    await page
      .getByRole('radiogroup', { name: 'Perfil' })
      .getByText('Público', { exact: true })
      .click();
    await capture(page, testInfo, '05-onboarding-visibilidade');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByRole('heading', { name: 'Seu feed' })).toBeVisible();
    await page.getByRole('button', { name: 'Confirmar e continuar' }).click();
    await expect(page.getByRole('heading', { name: 'Traga sua biblioteca' })).toBeVisible();
    await capture(page, testInfo, '05b-onboarding-biblioteca');
    await page.getByRole('button', { name: 'Pular por agora' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
  });

  await test.step('perfil com foto e bio', async () => {
    await page.goto('/configuracoes/perfil');
    await page.getByLabel('Escolher foto de perfil').setInputFiles({
      name: 'avatar.png',
      mimeType: 'image/png',
      buffer: await makeAvatarPng(page),
    });
    // Janela de recorte (Fase 13A): enquadra e confirma; só a imagem final sobe.
    const crop = page.getByRole('dialog', { name: 'Ajustar a foto' });
    await expect(crop).toBeVisible();
    await expect(crop.getByRole('button', { name: 'Usar esta foto' })).toBeEnabled();
    await capture(page, testInfo, '06a-recorte-da-foto');
    await crop.getByRole('button', { name: 'Usar esta foto' }).click();
    await expect(page.getByText('Foto atualizada.')).toBeVisible();
    await page
      .getByLabel('Bio')
      .fill('Zero RPGs desde 1998. Aguardando a squad para voltar ao Borderlands.');
    await page.getByRole('button', { name: 'Salvar perfil' }).click();
    await expect(page.getByText('Perfil salvo.')).toBeVisible();
    await expect(
      page.getByRole('img', { name: `Foto de ${user.displayName}` }).first(),
    ).toBeVisible();
    // Fecha os avisos para o print não cobrir o formulário (eles também somem sozinhos).
    const closeToast = page.getByRole('button', { name: 'Fechar aviso' });
    while ((await closeToast.count()) > 0) {
      await closeToast
        .first()
        .click({ timeout: 1000 })
        .catch(() => undefined);
    }
    await expect(closeToast).toHaveCount(0);
    await capture(page, testInfo, '06-perfil-edicao');
    await page.goto('/perfil');
    await expect(page.getByRole('heading', { level: 1, name: user.displayName })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Editar perfil' })).toBeVisible();
    await capture(page, testInfo, '06-perfil');
  });

  await test.step('configurações e lixeira', async () => {
    await seedTrash(user.username);
    await page.goto('/configuracoes/dados');
    await expect(page.getByRole('heading', { level: 1, name: 'Meus dados' })).toBeVisible();
    const trash = page.getByRole('region', { name: 'Lixeira' });
    await expect(trash.getByText('Jogo da biblioteca · Hollow Knight')).toBeVisible();
    await expect(trash.getByText('Faltam 26 dias')).toBeVisible();
    await capture(page, testInfo, '07-configuracoes');
    if (process.env.E2E_SCREENSHOTS === '1') {
      // O card inteiro (a região é o conteúdo interno do card).
      await trash.locator('xpath=..').screenshot({
        path: `docs/relatorios/img/08-lixeira-${testInfo.project.name}.png`,
      });
    }
  });

  await test.step('perfil público como visitante sem conta', async () => {
    const visitor = await browser.newContext({ ...testInfo.project.use, colorScheme: 'dark' });
    const visitorPage = await visitor.newPage();
    await visitorPage.goto(`/u/${user.username}`);
    await expect(
      visitorPage.getByRole('heading', { level: 1, name: user.displayName }),
    ).toBeVisible();
    await expect(visitorPage.getByText('Aguardando a squad', { exact: false })).toBeVisible();
    await expect(
      visitorPage.getByRole('img', { name: `Foto de ${user.displayName}` }),
    ).toBeVisible();
    await capture(visitorPage, testInfo, '09-perfil-publico-visitante');
    await visitor.close();
  });

  const newPassword = `${user.password}Nova9`;
  await test.step('trocar a senha exige a senha atual (Fase 13A)', async () => {
    await page.goto('/configuracoes/conta');
    await page.getByLabel('Senha atual').fill('senhaErrada1');
    await page.getByLabel('Nova senha', { exact: true }).fill(newPassword);
    await page.getByLabel('Confirme a nova senha').fill(newPassword);
    await page.getByRole('button', { name: 'Trocar senha' }).click();
    await expect(page.getByRole('alert')).toContainText('A senha atual está incorreta.');
    await page.getByLabel('Senha atual').fill(user.password);
    await page.getByRole('button', { name: 'Trocar senha' }).click();
    await expect(page.getByText('Senha alterada.')).toBeVisible();
    await capture(page, testInfo, '07b-conta-senha');
  });

  await test.step('sair e entrar de novo pela landing', async () => {
    await page.goto('/configuracoes/conta');
    await page.getByRole('button', { name: 'Sair…' }).click();
    await page.getByRole('button', { name: 'Sair deste aparelho' }).click();
    await expect(page).toHaveURL(/\/entrar/);
    await page.goto('/');
    await page.getByRole('link', { name: 'Já tenho conta' }).click();
    await page.getByLabel('E-mail').fill(user.email);
    await page.getByLabel('Senha').fill(newPassword);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
  });

  expect(errors).toEqual([]);
});

test('perfil privado não aparece para visitante', async ({ page }) => {
  await page.goto('/u/perfil_que_nao_existe');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Perfil não disponível' }),
  ).toBeVisible();
});
