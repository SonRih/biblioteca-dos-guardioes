import { randomUUID } from 'node:crypto';

import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import { capture, localSupabase, readyUser, signIn } from './helpers';

/** UUID v7 (as tabelas da jornada exigem). */
function uuidv7(): string {
  const hex = Date.now().toString(16).padStart(12, '0') + randomUUID().replace(/-/g, '').slice(12);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-7${hex.slice(13, 16)}-${((parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80).toString(16)}${hex.slice(18, 20)}-${hex.slice(20, 32)}`;
}

function adminClient() {
  const { url, serviceKey } = localSupabase();
  return createClient(url, serviceKey, { auth: { persistSession: false } });
}

type Admin = ReturnType<typeof adminClient>;

async function profileId(admin: Admin, username: string): Promise<string> {
  const profile = await admin.from('profiles').select('id').eq('username', username).single();
  if (profile.error) {
    throw new Error('perfil não encontrado');
  }
  return String(profile.data.id);
}

/** Nome de exibição único (a tela de busca e os botões usam o nome). */
async function rename(admin: Admin, username: string, displayName: string) {
  const updated = await admin
    .from('profiles')
    .update({ display_name: displayName })
    .eq('username', username);
  if (updated.error) {
    throw new Error('falha ao renomear');
  }
}

/** Visibilidade padrão "Amigos" (o que o onboarding sugere), pela service role. */
async function shareWithFriends(admin: Admin, userId: string) {
  const updated = await admin
    .from('user_settings')
    .update({
      library_visibility: 'FRIENDS',
      default_game_visibility: 'FRIENDS',
      default_completion_visibility: 'FRIENDS',
    })
    .eq('user_id', userId);
  if (updated.error) {
    throw new Error('falha ao compartilhar com amigos');
  }
}

async function addToLibrary(admin: Admin, userId: string, gameId: string): Promise<string> {
  const id = uuidv7();
  const inserted = await admin
    .from('user_games')
    .insert({ id, user_id: userId, game_id: gameId, server_seq: 0, visibility: 'FRIENDS' });
  if (inserted.error) {
    throw new Error('falha ao adicionar o jogo');
  }
  return id;
}

/**
 * Social ponta a ponta com dois usuários (Fase 9, ADR-014, ADR-056, ADR-057):
 * A pede amizade e B aceita → A conclui um jogo com B marcado → B confirma e registra
 * a própria conclusão → a atividade de A aparece no feed de B, que reage e comenta →
 * A rebaixa a conclusão para "Só eu" e a atividade some para B → A bloqueia B.
 */
test('social: amizade, participante, feed, reação, comentário, rebaixar e bloquear', async ({
  browser,
}, testInfo) => {
  const mobile = testInfo.project.name === 'mobile';
  const a = await readyUser(mobile ? 'socam' : 'socad');
  const b = await readyUser(mobile ? 'socbm' : 'socbd');
  const admin = adminClient();
  const [aId, bId] = [await profileId(admin, a.username), await profileId(admin, b.username)];
  const nameA = `Ana ${a.username.slice(-4)}`;
  const nameB = `Bia ${b.username.slice(-4)} (exemplo)`;
  await rename(admin, a.username, nameA);
  await rename(admin, b.username, nameB);
  await shareWithFriends(admin, aId);
  await shareWithFriends(admin, bId);

  const title = `Cooperativo ${a.username.slice(-4)}`;
  const game = await admin
    .from('games')
    .insert({ title, first_release_on: '2024-01-01', first_release_precision: 'YEAR' })
    .select('id')
    .single();
  if (game.error) {
    throw new Error('falha ao criar o jogo do catálogo');
  }
  const aGame = await addToLibrary(admin, aId, String(game.data.id));
  await addToLibrary(admin, bId, String(game.data.id));

  const pageA = await (await browser.newContext()).newPage();
  const pageB = await (await browser.newContext()).newPage();
  await signIn(pageA, a);
  await signIn(pageB, b);
  await expect(pageA.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
  await expect(pageB.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await test.step('A pede amizade a B e B aceita', async () => {
    await pageB.goto(`/u/${a.username}`);
    await capture(pageB, testInfo, 'social-perfil-adicionar-amigo');
    await pageA.goto('/amigos');
    await pageA.getByLabel('Nome de usuário').fill(b.username);
    await pageA.getByRole('button', { name: `Adicionar ${nameB}` }).click();
    await expect(pageA.getByText('Pedido de amizade enviado.')).toBeVisible();

    await pageB.goto('/amigos');
    const received = pageB.getByRole('region', { name: /^Pedidos recebidos/ });
    await expect(received).toContainText(nameA);
    await received.getByRole('button', { name: `Aceitar ${nameA}` }).click();
    await expect(pageB.getByRole('region', { name: /^Seus amigos/ })).toContainText(nameA);
    await capture(pageB, testInfo, 'social-amigos');
  });

  await test.step('A conclui o jogo com B marcado (pendente)', async () => {
    await pageA.goto(`/biblioteca/jogo/${aGame}?aba=conclusoes`);
    await pageA.getByRole('button', { name: 'Registrar conclusão' }).click();
    const dialog = pageA.getByRole('dialog', { name: 'Registrar conclusão' });
    // O seletor de companheiros oferece os amigos do app ("no app"): marcar B é adicioná-lo.
    await dialog.getByPlaceholder('Buscar ou criar companheiro').fill(nameB);
    await dialog
      .getByRole('button', { name: `Adicionar ${nameB}`, exact: true })
      .first()
      .click();
    await capture(pageA, testInfo, 'social-conclusao-amigo-marcado');
    await dialog.getByRole('button', { name: 'Registrar conclusão' }).click();
    await expect(pageA.getByRole('heading', { name: '1ª conclusão' })).toBeVisible();
    await expect(pageA.getByText(`Com ${nameB} (aguardando)`)).toBeVisible();
  });

  await test.step('B confirma e registra a própria conclusão (nada é copiado)', async () => {
    await pageB.goto('/amigos');
    const invites = pageB.getByRole('region', { name: /^Convites de conclusão/ });
    await expect(invites).toContainText(`${nameA} marcou você em ${title}`);
    await invites.getByRole('button', { name: `Confirmar participação em ${title}` }).click();
    await expect(pageB.getByText('Participação confirmada.')).toBeVisible();
    await invites
      .getByRole('button', { name: `Registrar minha própria conclusão de ${title}` })
      .click();
    const dialog = pageB.getByRole('dialog', { name: 'Registrar conclusão' });
    // O aviso anterior pode cobrir o botão em telas pequenas: espera sumir.
    await expect(pageB.getByText('Participação confirmada.')).toBeHidden({ timeout: 15_000 });
    await dialog.getByRole('button', { name: 'Registrar conclusão' }).click();
    await expect(pageB.getByText('Conclusão salva.')).toBeVisible();

    // Para A, a marcação agora é de B confirmado.
    await pageA.reload();
    await expect(pageA.getByText(`Com ${nameB}`, { exact: false })).toBeVisible();
    await expect(pageA.getByText('(aguardando)')).toHaveCount(0);
  });

  await test.step('no Hall público de A, B aparece como amigo que confirmou (9.1B)', async () => {
    await pageB.goto(`/u/${a.username}`);
    const hall = pageB.getByRole('region', { name: /^Zerados/ });
    await hall.getByRole('button', { name: 'Conclusões' }).click();
    const link = hall.getByRole('link', { name: `${nameB} (@${b.username})` });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', `/u/${b.username}`);
  });

  await test.step('a atividade de A aparece no feed de B, que reage e comenta', async () => {
    await pageB.goto('/feed');
    const card = pageB.getByRole('article', { name: `${nameA} concluiu ${title}` });
    await expect(card).toBeVisible();
    await card.getByRole('button', { name: 'Curtir' }).click();
    await expect(card.getByRole('button', { name: /^Curtiu/ })).toContainText('Curtiu · 1');
    await card.getByRole('button', { name: /Comentários/ }).click();
    await card.getByLabel('Comentar').fill('Que parceria boa!');
    await card.getByRole('button', { name: 'Comentar' }).click();
    await expect(card.getByRole('list', { name: 'Comentários' })).toContainText(
      'Que parceria boa!',
    );
    await capture(pageB, testInfo, 'social-feed');

    // A vê o contador de novidades e o comentário no próprio card.
    await pageA.goto('/');
    const nav = pageA.getByRole('navigation', { name: 'Áreas' });
    // Menu adaptável (23/12): o Feed fica no topo se couber; senão, no "Mais", que soma as pendências.
    const more = nav.getByRole('button', { name: /^Mais/ });
    if (await nav.getByRole('link', { name: /Comunidade/ }).isVisible()) {
      await expect(nav.getByRole('link', { name: /Comunidade/ })).toContainText(
        'novidades na comunidade',
      );
    } else {
      await expect(more).toContainText('pendências');
      await more.click();
      await expect(pageA.getByRole('link', { name: /Comunidade/ })).toContainText(
        'novidades na comunidade',
      );
    }
    await capture(pageA, testInfo, 'social-inicio-unificado');
    await pageA.goto('/feed');
    const own = pageA.getByRole('article', { name: `${nameA} concluiu ${title}` });
    await expect(own).toContainText('Curtir · 1');
    await capture(pageA, testInfo, 'social-feed-dono');
  });

  await test.step('A publica na Comunidade; B vê, e some quando A apaga (ADR-111)', async () => {
    await pageA.goto('/feed');
    await pageA.getByLabel('Escreva para os seus amigos').fill('Bora jogar hoje?');
    await pageA.getByRole('button', { name: 'Publicar' }).click();
    const own = pageA.getByRole('article', { name: `${nameA} publicou` });
    await expect(own).toContainText('Bora jogar hoje?');
    await pageB.goto('/feed');
    const seen = pageB.getByRole('article', { name: `${nameA} publicou` });
    await expect(seen).toContainText('Bora jogar hoje?');
    await expect(seen.getByRole('button', { name: 'Apagar' })).toHaveCount(0);
    for (const tab of ['Capturas', 'Análises']) {
      await pageB.getByRole('link', { name: tab, exact: true }).click();
      await expect(
        pageB
          .getByText(/^Nenhuma (captura|análise) ainda$/)
          .or(pageB.getByRole('list', { name: tab })),
      ).toBeVisible();
    }
    await own.getByRole('button', { name: 'Apagar' }).click();
    await pageA.getByRole('button', { name: 'Apagar publicação' }).click();
    await expect(own).toHaveCount(0);
  });

  await test.step('A rebaixa a conclusão para "Só eu" e a atividade some para B', async () => {
    const downgraded = await admin
      .from('game_completions')
      .update({ visibility: 'PRIVATE' })
      .eq('user_game_id', aGame);
    expect(downgraded.error).toBeNull();
    await pageB.goto('/feed');
    await expect(pageB.getByRole('article', { name: `${nameA} concluiu ${title}` })).toHaveCount(0);
    // O dono continua vendo a própria atividade.
    await pageA.goto('/feed');
    await expect(pageA.getByRole('article', { name: `${nameA} concluiu ${title}` })).toBeVisible();
    const restored = await admin
      .from('game_completions')
      .update({ visibility: 'FRIENDS' })
      .eq('user_game_id', aGame);
    expect(restored.error).toBeNull();
    await pageB.reload();
    await expect(pageB.getByRole('article', { name: `${nameA} concluiu ${title}` })).toBeVisible();
  });

  await test.step('A bloqueia B: B perde o feed de A e não interage mais', async () => {
    await pageA.goto('/amigos');
    await pageA.getByRole('button', { name: `Bloquear ${nameB}` }).click();
    await pageA
      .getByRole('dialog', { name: `Bloquear ${nameB}?` })
      .getByRole('button', { name: 'Bloquear' })
      .click();
    await expect(pageA.getByRole('region', { name: /^Bloqueados/ })).toContainText(nameB);

    await pageB.goto('/feed');
    await expect(pageB.getByRole('article', { name: `${nameA} concluiu ${title}` })).toHaveCount(0);
    // Para B, o perfil de A se comporta como o de um não amigo; nada revela o bloqueio.
    await pageB.goto(`/u/${a.username}`);
    await expect(pageB.getByRole('button', { name: /Adicionar amigo/ })).toBeVisible();
  });

  await pageA.context().close();
  await pageB.context().close();
});

/** Etapa de feed do onboarding: confirmar ou desligar cada tipo antes de entrar. */
test('onboarding: etapa do feed explica que gerar atividade não é publicar', async ({
  page,
}, testInfo) => {
  const user = await readyUser(testInfo.project.name === 'mobile' ? 'onbfm' : 'onbfd');
  const admin = adminClient();
  const reset = await admin
    .from('user_settings')
    .update({ onboarding_completed_at: null })
    .eq('user_id', await profileId(admin, user.username));
  expect(reset.error).toBeNull();

  await signIn(page, user);
  await expect(page.getByRole('heading', { name: 'Boas-vindas à sua biblioteca' })).toBeVisible();
  await page.getByLabel('Nome de usuário').fill(user.username);
  await page.getByLabel('Nome de exibição').fill('Ana Guardiã');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Seu feed' })).toBeVisible();
  await expect(page.getByText(/Gerar uma atividade não é publicar/)).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Conclusões/ })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: /Momentos/ })).not.toBeChecked();
  await capture(page, testInfo, 'social-onboarding-feed');
  await page.getByRole('checkbox', { name: /Subidas de nível/ }).uncheck();
  await page.getByRole('button', { name: 'Confirmar e continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Traga sua biblioteca' })).toBeVisible();
  await page.getByRole('button', { name: 'Pular por agora' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
  // Já confirmou: sem aviso no Início; a escolha fica em Configurações.
  await expect(page.getByRole('region', { name: 'Novo: o feed de atividades' })).toHaveCount(0);
  await page.goto('/configuracoes/feed');
  await expect(
    page
      .getByRole('region', { name: 'O que seus amigos veem na atividade' })
      .getByRole('checkbox', { name: /Subidas de nível/ }),
  ).not.toBeChecked();
});
