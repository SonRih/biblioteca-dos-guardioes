import { mkdirSync } from 'node:fs';

import { expect, test, type Page } from '@playwright/test';

import { createClient } from '@supabase/supabase-js';

import { uniqueIgdbFixture } from './igdb-fixture';
import { localSupabase, openImportSource, readyUser, signIn } from './helpers';

/**
 * Prints do relatório com a biblioteca de demonstração (`pnpm seed:demo`).
 * Só roda com E2E_SCREENSHOTS=1 e DEMO_PRINTS=1 (nunca no CI: o CI não tem o demo).
 */
test.skip(
  process.env.E2E_SCREENSHOTS !== '1' || process.env.DEMO_PRINTS !== '1',
  'prints do demo só sob demanda',
);

/** Capas externas: espera a rede e a decodificação de todas as imagens. */
async function settle(page: Page) {
  await page.mouse.move(0, 0);
  // Página longa: imagens lazy abaixo da dobra só carregam se forçadas (o print é da página inteira).
  await page.evaluate(() => {
    for (const image of Array.from(document.images)) {
      image.loading = 'eager';
    }
  });
  await page.waitForLoadState('networkidle');
  // Só as imagens visíveis: capas dentro de <details> fechado (edições) nunca carregam.
  await page.waitForFunction(() =>
    Array.from(document.images)
      .filter((image) => image.getClientRects().length > 0)
      .every((image) => image.complete && image.naturalWidth > 0),
  );
  // Carregada não é pintada: espera a decodificação antes do print.
  await page.evaluate(() =>
    Promise.all(Array.from(document.images).map((image) => image.decode().catch(() => undefined))),
  );
}

async function shot(page: Page, project: string, name: string) {
  mkdirSync('docs/relatorios/img', { recursive: true });
  await settle(page);
  await page.screenshot({
    path: `docs/relatorios/img/${name}-${project}.png`,
    fullPage: true,
    animations: 'disabled',
  });
}

test('prints da Fase 4', async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  await signIn(page, { email: 'demo@guardioes.local', password: 'guardiao-demo-123' });
  await expect(page.getByRole('heading', { name: 'Missão atual' })).toBeVisible();
  await shot(page, project, '30-inicio-missao-atual');

  await page.goto('/biblioteca');
  await expect(page.getByRole('article').first()).toBeVisible();
  await shot(page, project, '31-biblioteca-grade');

  await page.goto('/biblioteca?ver=lista&ordem=tempo');
  await expect(page.getByRole('radio', { name: 'Lista' })).toBeChecked();
  await shot(page, project, '32-biblioteca-lista');

  await page.goto('/biblioteca/adicionar');
  await page.getByLabel('Buscar jogo').fill('borderlands');
  await expect(page.getByRole('list', { name: 'Na sua biblioteca' })).toBeVisible();
  await shot(page, project, '33-adicionar-jogo');

  await page.goto('/biblioteca');
  await page.getByRole('link', { name: 'Just Cause 3' }).click();
  await expect(page.getByRole('heading', { name: 'Tempo de jogo' })).toBeVisible();
  await shot(page, project, '34-pagina-do-jogo');

  const playtime = page.getByRole('region', { name: 'Tempo de jogo' });
  await settle(page);
  await playtime.screenshot({ path: `docs/relatorios/img/35-tempo-de-jogo-${project}.png` });
});

/** Prints da Fase 5 (Jornada) com a jornada do demo (`pnpm seed:demo`). */
test('prints da Fase 5', async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  await signIn(page, { email: 'demo@guardioes.local', password: 'guardiao-demo-123' });
  const zerados = page.getByRole('region', { name: 'Últimos zerados' });
  await expect(zerados.getByRole('article').first()).toBeVisible();
  await shot(page, project, '50-inicio-ultimos-zerados');

  await page.getByRole('button', { name: /^Registrar sessão de .*Division 2/ }).click();
  const session = page.getByRole('dialog', { name: 'Registrar sessão' });
  await session.getByRole('textbox', { name: 'Horas' }).fill('2');
  await session.getByLabel('Nota curta (opcional)').fill('Incursão com a squad.');
  await settle(page);
  await page.screenshot({
    path: `docs/relatorios/img/51-registrar-sessao-${project}.png`,
    animations: 'disabled',
  });
  await session.getByRole('button', { name: 'Cancelar' }).click();

  await page.goto('/biblioteca');
  await page.getByRole('link', { name: 'Alan Wake', exact: true }).click();
  await page.getByRole('tab', { name: 'Jornada' }).click();
  await expect(page.getByText('O farol de Bright Falls')).toBeVisible();
  await shot(page, project, '52-jornada');

  await page.getByRole('tab', { name: 'Conclusões' }).click();
  await expect(page.getByRole('heading', { name: '2ª — replay' })).toBeVisible();
  await shot(page, project, '53-conclusoes');

  await page.getByRole('tab', { name: 'Capturas' }).click();
  await expect(page.getByRole('list', { name: 'Galeria de capturas' })).toBeVisible();
  await shot(page, project, '54-capturas-galeria');

  await page.getByRole('button', { name: 'Ampliar O farol, na segunda vez' }).click();
  await expect(page.getByRole('dialog', { name: 'O farol, na segunda vez' })).toBeVisible();
  await settle(page);
  await page.screenshot({
    path: `docs/relatorios/img/55-capturas-ampliada-${project}.png`,
    animations: 'disabled',
  });
  await page.keyboard.press('Escape');

  await page.getByRole('tab', { name: 'Conquistas' }).click();
  await expect(page.getByText('Caçador de garrafas')).toBeVisible();
  await shot(page, project, '56-conquistas');

  await page.goto('/zerados');
  await expect(page.getByRole('heading', { level: 1, name: 'Zerados' })).toBeVisible();
  await shot(page, project, '57-hall-da-fama');

  await page.goto('/biblioteca');
  await page.getByRole('link', { name: 'Counter-Strike 2', exact: true }).click();
  await page.getByRole('tab', { name: 'Jornada' }).click();
  await expect(page.getByText('Marco: Cheguei a 15.000 no Premier')).toBeVisible();
  await shot(page, project, '58-marcos-jogo-continuo');
});

/**
 * Prints da Fase 4.5 com o IGDB real: exigem as Edge Functions servidas com as
 * credenciais de supabase/.env.local e o demo vinculado (`pnpm link:demo-igdb`).
 */
test('prints da Fase 4.5', async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  await signIn(page, { email: 'demo@guardioes.local', password: 'guardiao-demo-123' });
  await expect(page.getByRole('heading', { name: 'Missão atual' })).toBeVisible();

  await page.goto('/biblioteca/adicionar');
  await page.getByLabel('Buscar jogo').fill('Resident Evil 4');
  await expect(page.getByRole('list', { name: 'Do IGDB' })).toBeVisible();
  await shot(page, project, '40-busca-igdb');

  await page.goto('/biblioteca');
  await expect(page.getByRole('article').first()).toBeVisible();
  await shot(page, project, '41-biblioteca-capas-igdb');

  await page.getByRole('link', { name: 'skate.' }).click();
  await expect(
    page.getByRole('heading', { name: 'Encontramos este jogo no IGDB — vincular?' }),
  ).toBeVisible();
  await shot(page, project, '42-vinculo-sugerido');

  await page.getByRole('button', { name: /^Ver o que muda com/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('table', { name: 'O que muda ao vincular' })).toBeVisible();
  await settle(page);
  await page.screenshot({
    path: `docs/relatorios/img/43-vinculo-comparacao-${project}.png`,
    animations: 'disabled',
  });
  await dialog.getByRole('button', { name: 'Cancelar' }).click();

  await page.goto('/configuracoes/importar');
  const health = page.getByRole('list', { name: 'Conexões' });
  await expect(health.getByText('Funcionando')).toBeVisible();
  await settle(page);
  await page
    .getByRole('region', { name: 'Saúde das conexões' })
    .screenshot({ path: `docs/relatorios/img/44-saude-das-conexoes-${project}.png` });
});

test('prints da Fase 6 (Estatísticas)', async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  await signIn(page, { email: 'demo@guardioes.local', password: 'guardiao-demo-123' });
  await expect(page.getByRole('heading', { name: 'Missão atual' })).toBeVisible();

  const views = [
    ['', 'Panorama', '60-estatisticas-panorama'],
    ['&visao=tempo', 'Tempo jogado', '61-estatisticas-tempo'],
    ['&visao=conclusoes', 'Conclusões ao longo do tempo', '62-estatisticas-conclusoes'],
    ['&visao=generos', 'Na biblioteca', '63-estatisticas-generos-plataformas'],
    ['&visao=backlog', 'Tamanho do backlog', '64-estatisticas-backlog-pausas'],
  ] as const;
  for (const [query, ready, name] of views) {
    await page.goto(`/estatisticas?periodo=vida${query}`);
    await expect(page.getByRole('heading', { name: ready }).first()).toBeVisible();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    await shot(page, project, name);
  }

  await page.goto('/estatisticas?periodo=2025&comparar=1');
  await expect(page.getByText(/Comparando com o período anterior/)).toBeVisible();
  await shot(page, project, '65-estatisticas-comparativo');
});

test('prints da Fase 6 (crônica, atividade e resumo)', async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  await signIn(page, { email: 'demo@guardioes.local', password: 'guardiao-demo-123' });
  const activity = page.getByRole('region', { name: /^Atividade em/ });
  await expect(activity.getByRole('figure')).toBeVisible();
  await shot(page, project, '66-inicio-cronica');

  await page.goto('/estatisticas?visao=atividade&periodo=2025');
  await expect(page.getByRole('figure', { name: 'Atividade em 2025' })).toBeVisible();
  await shot(page, project, '67-mapa-de-atividade');

  await page.goto('/estatisticas/ano/2025');
  await expect(page.getByRole('heading', { name: 'Seu 2025' })).toBeVisible();
  await expect(page.getByRole('figure', { name: 'Atividade em 2025' })).toBeVisible();
  await shot(page, project, '68-resumo-do-ano');

  await page.goto('/u/guardiao_demo');
  await expect(page.getByRole('heading', { name: /Estatísticas de/ })).toBeVisible();
  await shot(page, project, '69-perfil-publico-estatisticas');
});

test('prints da Fase 7A (Coleções)', async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  await signIn(page, { email: 'demo@guardioes.local', password: 'guardiao-demo-123' });
  await expect(page.getByRole('heading', { name: 'Missão atual' })).toBeVisible();

  await page.goto('/colecoes');
  await expect(page.getByRole('list', { name: 'Suas listas' })).toBeVisible();
  await shot(page, project, '70-colecoes-lista');

  await page.getByRole('link', { name: /Jogos para jogar com a squad/ }).click();
  await expect(page.getByRole('list', { name: /Jogos de / })).toBeVisible();
  await shot(page, project, '71-colecoes-detalhe');

  await page.goto('/estatisticas?periodo=vida&visao=conclusoes');
  await expect(page.getByRole('figure', { name: 'Conclusões ao longo do tempo' })).toBeVisible();
  await shot(page, project, '72-estatisticas-eixo-inteiro');
});

test('prints da Fase 7B (Wishlist)', async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  await signIn(page, { email: 'demo@guardioes.local', password: 'guardiao-demo-123' });
  await expect(page.getByRole('heading', { name: 'Missão atual' })).toBeVisible();

  await page.goto('/wishlist?ordem=faixa');
  await expect(page.getByText('✓ Na sua faixa!')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Próximos lançamentos' })).toBeVisible();
  await shot(page, project, '73-wishlist');

  await page.getByRole('button', { name: 'Editar Hades II' }).click();
  await expect(page.getByRole('dialog', { name: 'Editar Hades II' })).toBeVisible();
  await settle(page);
  await page.screenshot({
    path: `docs/relatorios/img/74-wishlist-editar-${project}.png`,
    animations: 'disabled',
  });
});

test('prints da Fase 7C (Zerados)', async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  await signIn(page, { email: 'demo@guardioes.local', password: 'guardiao-demo-123' });
  await expect(page.getByRole('heading', { name: 'Missão atual' })).toBeVisible();

  await page.goto('/zerados');
  await expect(page.getByRole('region', { name: 'Estante por ano' })).toBeVisible();
  await shot(page, project, '75-hall-estante');

  await page
    .getByRole('article', { name: 'Alan Wake' })
    .getByRole('link', { name: 'Alan Wake' })
    .click();
  await expect(page.getByRole('article', { name: '2ª — replay' })).toBeVisible();
  await shot(page, project, '76-hall-detalhe-replay');

  await page.goto('/zerados?agrupar=nenhum&ordem=nota&tipo=MAIN');
  await expect(page.getByLabel('Ordenar')).toHaveValue('nota');
  await shot(page, project, '77-hall-ordenado-por-nota');

  // O dono vê o próprio perfil com tudo; a RLS das conclusões decide para os outros (pgTAP 192).
  await page.goto('/u/guardiao_demo');
  await expect(page.getByRole('region', { name: /Zerados/ })).toBeVisible();
  await shot(page, project, '78-perfil-hall');
});

test('prints da Fase 8 (Gamificação)', async ({ page, browser }, testInfo) => {
  const project = testInfo.project.name;
  await signIn(page, { email: 'demo@guardioes.local', password: 'guardiao-demo-123' });
  await expect(page.getByRole('heading', { name: 'Missão atual' })).toBeVisible();

  // XP e medalhas do demo vêm da jornada registrada (rebuild/triggers), nada inventado.
  await page.goto('/progresso');
  await expect(page.getByRole('list', { name: 'Eventos de XP' })).toBeVisible();
  await shot(page, project, '79-seu-progresso');

  await page.goto('/medalhas');
  await expect(page.getByRole('article', { name: 'Squad Bronze' })).toBeVisible();
  await shot(page, project, '80-medalhas');

  // Escolhas do usuário: título, borda e vitrine (só o que o demo desbloqueou).
  await page.goto('/configuracoes/perfil');
  const region = page.getByRole('region', { name: 'Título, moldura, banner e vitrine' });
  await region.getByLabel('Título').selectOption({ label: 'Parceiro de Squad' });
  await expect(page.getByText('Título salvo.')).toBeVisible();
  await region.getByLabel('Moldura da foto').selectOption({ label: 'Moldura Bronze' });
  await expect(page.getByText('Moldura salva.')).toBeVisible();
  for (const name of [/Squad Bronze/, /Zerador Bronze/, /Curador Prata/, /De novo! Bronze/]) {
    const box = region.getByRole('checkbox', { name });
    if (!(await box.isChecked())) {
      await box.check();
    }
  }
  await region.getByRole('button', { name: 'Salvar vitrine' }).click();
  await expect(page.getByText('Vitrine salva.')).toBeVisible();
  await shot(page, project, '81-perfil-recompensas');

  // Visitante sem conta: perfil e Medalhas públicos neste ambiente local (configuração do usuário).
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const demo = await admin.from('profiles').select('id').eq('username', 'guardiao_demo').single();
  await admin
    .from('user_settings')
    .update({ profile_visibility: 'PUBLIC', achievements_visibility: 'PUBLIC' })
    .eq('user_id', demo.data?.id ?? '');
  const visitor = await browser.newContext({ ...testInfo.project.use });
  const anonymous = await visitor.newPage();
  await anonymous.goto('/u/guardiao_demo');
  await expect(anonymous.getByRole('region', { name: 'Vitrine' })).toBeVisible();
  await shot(anonymous, project, '82-perfil-publico-anonimo');
  await visitor.close();
});

test('prints da Fase 8.5 (Jornada viva)', async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  await signIn(page, { email: 'demo@guardioes.local', password: 'guardiao-demo-123' });
  await expect(page.getByRole('heading', { name: 'Missão atual' })).toBeVisible();
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const demo = await admin.from('profiles').select('id').eq('username', 'guardiao_demo').single();

  // Sessão iniciada pela tela; o início vai 72 min para trás só para o print (service role).
  await page.goto('/biblioteca');
  await page.getByRole('button', { name: 'Iniciar sessão de Tom Clancy’s The Division 2' }).click();
  await expect(page.getByText(/Sessão de Tom Clancy’s The Division 2 iniciada/)).toBeVisible();
  await admin
    .from('active_sessions')
    .update({ started_at: new Date(Date.now() - 72 * 60_000).toISOString() })
    .eq('user_id', demo.data?.id ?? '');
  await page.reload();
  await expect(page.getByRole('complementary', { name: 'Sessão em andamento' })).toBeVisible();
  await settle(page);
  await page.screenshot({
    path: `docs/relatorios/img/84-widget-flutuante-${project}.png`,
    animations: 'disabled',
  });

  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Sessão atual' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Continuar jogando' })).toBeVisible();
  await shot(page, project, '83-inicio-sessao-atual');
  // A sessão do print é descartada: o demo continua só com a jornada do dono.
  await admin
    .from('active_sessions')
    .delete()
    .eq('user_id', demo.data?.id ?? '');

  // Compra de exemplo digitada no print (o demo não tem preços pagos do dono); removida no fim.
  await page.goto('/biblioteca');
  await page
    .getByRole('article', { name: 'Tom Clancy’s The Division 2' })
    .getByRole('link', { name: 'Tom Clancy’s The Division 2' })
    .click();
  const purchases = page.getByRole('region', { name: 'Compras' });
  await purchases.getByRole('button', { name: 'Registrar compra' }).click();
  const dialog = page.getByRole('dialog', { name: 'Registrar compra' });
  await dialog.getByLabel('Quanto você pagou (R$)').fill('49,90');
  await dialog.getByLabel('Loja (opcional)').fill('Steam');
  await dialog.getByRole('button', { name: 'Registrar compra' }).click();
  await expect(purchases).toContainText(/Você pagou R\$\s49,90/);
  await shot(page, project, '85-jogo-compras');

  await page.goto('/estatisticas?visao=custo&periodo=vida');
  await expect(page.getByRole('list', { name: 'Valeram cada centavo' })).toBeVisible();
  await shot(page, project, '86-estatisticas-custo');

  await admin
    .from('game_purchases')
    .delete()
    .eq('user_id', demo.data?.id ?? '');
});

test('prints da Fase 9.1 (social com a amiga de exemplo)', async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  await signIn(page, { email: 'demo@guardioes.local', password: 'guardiao-demo-123' });
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
  await shot(page, project, '90-inicio');

  await page.goto('/feed');
  await expect(page.getByRole('article', { name: /Bruna \(exemplo\)/ }).first()).toBeVisible();
  await shot(page, project, '91-feed');

  await page.goto('/amigos');
  await expect(page.getByRole('region', { name: /^Seus amigos/ })).toContainText('Bruna (exemplo)');
  await shot(page, project, '92-amigos');

  // Perfil público do demo como os amigos veem; "Conclusões" mostra quem confirmou.
  await page.goto('/u/guardiao_demo');
  const hall = page.getByRole('region', { name: /^Zerados/ });
  await expect(hall).toBeVisible();
  const card = hall.getByRole('listitem').filter({ hasText: 'Alan Wake' });
  await card.getByRole('button', { name: 'Conclusões' }).click();
  await expect(card.getByRole('link', { name: /Bruna \(exemplo\)/ })).toBeVisible();
  await shot(page, project, '93-perfil-publico');
});

/** Sem rede as capas externas não carregam: o print não espera por elas (a capa vira o placeholder). */
async function shotOffline(page: Page, project: string, name: string) {
  mkdirSync('docs/relatorios/img', { recursive: true });
  await page.mouse.move(0, 0);
  await page.waitForTimeout(800);
  await page.screenshot({
    path: `docs/relatorios/img/${name}-${project}.png`,
    fullPage: true,
    animations: 'disabled',
  });
}

test('prints da Fase 10 (offline com o demo)', async ({ page, context }, testInfo) => {
  const project = testInfo.project.name;
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const demo = await admin.from('profiles').select('id').eq('username', 'guardiao_demo').single();
  const demoId = String(demo.data?.id);
  const click = (locator: import('@playwright/test').Locator) =>
    locator.evaluate((element) => {
      (element as HTMLElement).click();
    });

  await signIn(page, { email: 'demo@guardioes.local', password: 'guardiao-demo-123' });
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  // Aquece o cache: biblioteca, jogos, estatísticas e progresso.
  await page.goto('/biblioteca');
  await expect(page.getByRole('article').first()).toBeVisible();
  await page.goto('/estatisticas');
  await expect(page.getByRole('heading', { level: 1, name: 'Estatísticas' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.goto('/progresso');
  await expect(page.getByRole('heading', { level: 1, name: 'Seu progresso' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.goto('/biblioteca');
  await page.getByRole('link', { name: 'Alan Wake', exact: true }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Alan Wake' })).toBeVisible();
  for (const tab of ['Jornada', 'Conclusões', 'Capturas', 'Visão geral']) {
    await page.getByRole('tab', { name: tab }).click();
  }
  const alanUrl = page.url();
  await page.goto('/biblioteca');
  await page
    .getByRole('link', { name: /Division 2/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: /Division 2/ })).toBeVisible();
  const divisionUrl = page.url();
  await expect(page.getByText('Tudo sincronizado').first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(3000);

  await context.setOffline(true);

  // 1. Capturas e sessão na fila, indicador com pendências.
  await page.goto(alanUrl);
  await expect(page.getByRole('heading', { level: 1, name: 'Alan Wake' })).toBeVisible();
  await page.getByRole('tab', { name: 'Capturas' }).click();
  const png = await makeAvatarPngFor(page);
  await page
    .getByLabel('Enviar captura')
    .setInputFiles({ name: 'print.png', mimeType: 'image/png', buffer: png });
  const dialog = page.getByRole('dialog', { name: 'Nova captura' });
  await dialog.getByLabel('Legenda (opcional)').fill('Capturada sem internet (exemplo)');
  await click(dialog.getByRole('button', { name: 'Enviar captura' }));
  await expect(page.getByRole('button', { name: /Ampliar Capturada sem internet/ })).toBeVisible();
  await shotOffline(page, project, '100-captura-aguardando');

  await page.getByRole('button', { name: 'Registrar sessão' }).click();
  const session = page.getByRole('dialog', { name: 'Registrar sessão' });
  await session.getByRole('textbox', { name: 'Horas' }).fill('1');
  await session.getByLabel('Nota curta (opcional)').fill('Sessão sem internet (exemplo)');
  await click(session.getByRole('button', { name: 'Registrar' }));
  await expect(
    page.getByText(/Offline · \d+ (alteração|alterações) (pendente|pendentes)/).first(),
  ).toBeVisible();
  await page.getByRole('tab', { name: 'Jornada' }).click();
  await shotOffline(page, project, '101-offline-pendencias');

  // 2. Tela Sincronização.
  await page.goto('/configuracoes#sincronizacao');
  await expect(page.getByRole('region', { name: 'Sincronização' })).toBeVisible();
  await shotOffline(page, project, '102-sincronizacao');

  // 3. Estatísticas em cache, com a data.
  await page.goto('/estatisticas');
  await expect(page.getByText(/Sem conexão — dados de/)).toBeVisible();
  await shotOffline(page, project, '103-estatisticas-em-cache');

  // 4. Conflito: outro aparelho (a service role) muda o status enquanto este está offline.
  await page.goto(divisionUrl);
  await page.getByRole('button', { name: 'Mudar status e destaque' }).click();
  await click(page.getByRole('button', { name: 'Na fila' }));
  const divisionId = divisionUrl.split('/').pop() ?? '';
  const row = await admin.from('user_games').select('status').eq('id', divisionId).single();
  const original = (row.data?.status ?? 'PLAYING') as 'PLAYING' | 'BACKLOG';
  await admin.from('user_games').update({ status: 'DROPPED' }).eq('id', divisionId);
  await context.setOffline(false);
  const notice = page.getByRole('region', { name: 'Este jogo mudou em outro aparelho' });
  await expect(notice).toBeVisible({ timeout: 30_000 });
  await shotOffline(page, project, '104-conflito-status');

  // Limpeza: o demo volta ao que era.
  await click(notice.getByRole('button', { name: 'Usar a do servidor' }));
  await admin.from('user_games').update({ status: original }).eq('id', divisionId);
  await expect(page.getByText('Tudo sincronizado').first()).toBeVisible({ timeout: 30_000 });
  await admin
    .from('game_sessions')
    .delete()
    .eq('user_id', demoId)
    .eq('note', 'Sessão sem internet (exemplo)');
  await admin
    .from('captures')
    .delete()
    .eq('user_id', demoId)
    .eq('caption', 'Capturada sem internet (exemplo)');
});

/** Imagem de exemplo gerada no navegador (nada de terceiros). */
async function makeAvatarPngFor(page: Page): Promise<Buffer> {
  const { makeAvatarPng } = await import('./helpers');
  return makeAvatarPng(page);
}

/** Fase 11 (uso diário) com o demo: menu, Zerados, sessão pausada, lembrete, "parei às" e repetido. */
test('prints da Fase 11 (uso diário com o demo)', async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const demo = await admin.from('profiles').select('id').eq('username', 'guardiao_demo').single();
  const demoId = String(demo.data?.id);
  const minutesAgo = (minutes: number) => {
    const moment = new Date(Date.now() - minutes * 60_000);
    moment.setSeconds(0, 0);
    return moment.toISOString();
  };
  await admin.from('active_sessions').delete().eq('user_id', demoId);

  await signIn(page, { email: 'demo@guardioes.local', password: 'guardiao-demo-123' });
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  // 1. Menu enxuto e o "Mais" aberto.
  const more = page.getByRole('button', { name: /^Mais/ });
  if ((page.viewportSize()?.width ?? 0) < 1024) {
    await more.click();
    await expect(page.locator('#menu-mais')).toBeVisible();
    await shot(page, project, '110-menu-mais');
    await page.keyboard.press('Escape');
  }

  // 2. Zerados.
  await page.goto('/zerados');
  await expect(page.getByRole('heading', { level: 1, name: /Zerados/ })).toBeVisible();
  await shot(page, project, '111-zerados');
  await page.getByRole('button', { name: 'Detalhada' }).click();
  await shot(page, project, '111b-zerados-detalhado');
  await page.getByRole('button', { name: 'Compacta' }).click();

  // 3. Sessão pausada.
  await page.goto('/biblioteca');
  await page
    .getByRole('link', { name: /Division 2/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: /Division 2/ })).toBeVisible();
  await page
    .getByRole('main')
    .getByRole('button', { name: /^Iniciar sessão de / })
    .click();
  await expect(page.getByText(/Sessão de .* iniciada/)).toBeVisible();
  await admin
    .from('active_sessions')
    .update({ started_at: minutesAgo(75), resumed_at: minutesAgo(45) })
    .eq('user_id', demoId);
  await page.goto('/');
  const card = page.getByRole('region', { name: 'Sessão atual' });
  await card.getByRole('button', { name: /^Pausar sessão de / }).click();
  await expect(card.getByText('Pausada')).toBeVisible();
  await shot(page, project, '112-sessao-pausada');
  await card.getByRole('button', { name: /^Retomar sessão de / }).click();

  // 4. "Parei às".
  await card.getByRole('button', { name: 'Parei às…' }).click();
  const stop = page.getByRole('dialog', { name: 'Parei de jogar às…' });
  await expect(stop).toBeVisible();
  const hhmm = await page.evaluate(() => {
    const moment = new Date(Date.now() - 20 * 60_000);
    return `${String(moment.getHours()).padStart(2, '0')}:${String(moment.getMinutes()).padStart(2, '0')}`;
  });
  await stop.getByLabel('Parei de jogar às').fill(hhmm);
  await shot(page, project, '114-parei-as');
  await stop.getByRole('button', { name: 'Cancelar' }).click();

  // 5. Lembrete de 3 h.
  await admin
    .from('active_sessions')
    .update({ started_at: minutesAgo(260), resumed_at: minutesAgo(250) })
    .eq('user_id', demoId);
  await page.goto('/');
  await expect(page.getByRole('dialog', { name: /^Ainda jogando/ })).toBeVisible();
  await shot(page, project, '113-lembrete');
  await admin.from('active_sessions').delete().eq('user_id', demoId);

  // 6. "Tenho esse jogo?".
  await page.goto('/biblioteca');
  const search = page.getByRole('region', { name: 'Tenho esse jogo?' });
  await search.getByRole('searchbox').fill('division');
  await expect(search.getByRole('list', { name: 'Onde está' })).toBeVisible();
  await shot(page, project, '115-tenho-esse-jogo');

  // 7. Aviso de repetido na wishlist.
  await page.goto('/wishlist/adicionar?q=Division');
  await page
    .getByRole('button', { name: /^Adicionar .*Division 2/, exact: false })
    .first()
    .click();
  await expect(page.getByText(/Você já tem este jogo/)).toBeVisible();
  await shot(page, project, '116-aviso-repetido');
});

/** Fase 11.1: identidade (landing, logo, favicon) e acabamento do uso diário com o demo. */
test('prints da Fase 11.1 (identidade e acabamento)', async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const demo = await admin.from('profiles').select('id').eq('username', 'guardiao_demo').single();
  const demoId = String(demo.data?.id);
  await admin.from('active_sessions').delete().eq('user_id', demoId);

  // 1. Landing nova (visitante) e favicon ampliado.
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await shot(page, project, '120-landing');
  await page.evaluate(() => {
    document.body.innerHTML = `<div style="display:flex;gap:32px;align-items:flex-end;padding:32px;background:#0b0b0d">${[
      16, 32, 64, 256,
    ]
      .map(
        (size) =>
          `<img src="/favicon.svg" width="${String(size)}" height="${String(size)}" alt="" />`,
      )
      .join('')}</div>`;
  });
  await page.waitForLoadState('networkidle');
  await page.screenshot({
    path: `docs/relatorios/img/121-favicon-${project}.png`,
    animations: 'disabled',
  });

  // 2. Início com a sessão no jogo principal: sem controles repetidos; widget ao rolar.
  await signIn(page, { email: 'demo@guardioes.local', password: 'guardiao-demo-123' });
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
  await expect(page.getByRole('banner')).toBeVisible();
  await page.screenshot({
    path: `docs/relatorios/img/122-cabecalho-${project}.png`,
    clip: { x: 0, y: 0, width: page.viewportSize()?.width ?? 1280, height: 170 },
    animations: 'disabled',
  });
  const mission = page.getByRole('article', { name: /^Jogo principal:/ });
  await mission.getByRole('button', { name: /^Iniciar sessão de / }).click();
  await expect(page.getByRole('region', { name: 'Sessão atual' })).toBeVisible();
  await expect(mission.getByText('Sessão em andamento acima')).toBeVisible();
  await shot(page, project, '123-missao-sem-repeticao');
  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
  });
  await expect(page.getByRole('complementary', { name: 'Sessão em andamento' })).toBeVisible();
  await expect(page.getByText(/Sessão de .* iniciada\./)).toBeHidden({ timeout: 20_000 });
  await page.mouse.move(0, 0);
  await page.screenshot({
    path: `docs/relatorios/img/124-widget-ao-rolar-${project}.png`,
    animations: 'disabled',
  });
  await admin.from('active_sessions').delete().eq('user_id', demoId);
});

/** Fase 12A: prateleira maior da landing (print "depois"; o "antes" é o 130-landing-antes). */
test('prints da Fase 12A (landing)', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await shot(page, testInfo.project.name, '131-landing-depois');
});

test('prints da Fase 12 (importação)', async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  // Torre de Cobre no catálogo com o appid do arquivo fictício: ligação exata.
  const known = await admin
    .from('game_external_refs')
    .select('id')
    .eq('source', 'STEAM')
    .eq('external_id', '100000')
    .maybeSingle();
  if (!known.data) {
    const game = await admin
      .from('games')
      .insert({
        title: 'Torre de Cobre',
        first_release_on: '2015-01-01',
        first_release_precision: 'YEAR',
      })
      .select('id')
      .single();
    await admin
      .from('game_external_refs')
      .insert({ game_id: String(game.data?.id), source: 'STEAM', external_id: '100000' });
  }
  const user = await readyUser(project === 'mobile' ? 'prtm' : 'prtd');
  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  // 1. Tela inicial de importação (fontes e Steam desconectada).
  await page.goto('/configuracoes/importar');
  await shot(page, project, '140-importar-escolha');
  await openImportSource(page, /^Steam/);
  await expect(page.getByRole('heading', { name: 'Steam', exact: true })).toBeVisible();
  await shot(page, project, '140-importar-fontes');

  // 2. Arquivo do Playnite: resumo e revisão.
  await page
    .getByLabel('Arquivo do Playnite')
    .setInputFiles('src/features/testing/fixtures/playnite-ficticio.json');
  await page.getByRole('button', { name: 'Enviar 31 jogos para revisão' }).click();
  await expect(page.getByLabel('Resumo da importação')).toContainText('31 jogos');
  await shot(page, project, '141-importar-resumo-revisao');

  // 3. Sugestão por título e ano (Torre de Cobre na Epic) e sem par.
  await page.getByRole('tab', { name: 'Sem par' }).click();
  await expect(page.getByLabel('Jogos para revisar')).toBeVisible();
  await shot(page, project, '142-importar-sem-par');

  // 4. Importar o que está ligado e criar alguns manuais; biblioteca com selos de loja.
  await page.getByLabel('Status inicial dos jogos importados').selectOption('BACKLOG');
  await page.getByRole('button', { name: /Importar os 1 já ligados/ }).click();
  await expect(page.getByLabel('Resumo da importação')).toContainText('1 importados');
  await page.getByRole('tab', { name: 'Sugestões' }).click();
  await page.getByRole('button', { name: 'É esse jogo' }).click();
  await page.getByRole('tab', { name: 'Sem par' }).click();
  for (const title of ['Rota Zero', 'Ecos do Sal', 'Vale das Lanternas']) {
    const row = page.getByRole('listitem').filter({ hasText: title }).first();
    await row.getByRole('button', { name: 'Criar como jogo manual' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: title })).toHaveCount(0);
  }
  await page.getByRole('button', { name: /Importar os \d+ já ligados/ }).click();
  await expect(page.getByLabel('Resumo da importação')).toContainText('5 importados');
  await page.goto('/biblioteca');
  await expect(page.getByRole('article', { name: 'Torre de Cobre' })).toBeVisible();
  await shot(page, project, '143-biblioteca-selos-de-loja');

  // 5. Jogo em duas lojas: tempo por fonte e por loja.
  await page.getByRole('link', { name: 'Torre de Cobre' }).first().click();
  await expect(page.getByLabel('Tempo por loja importada')).toBeVisible();
  await shot(page, project, '144-jogo-tempo-por-fonte');

  // 6. Planilha de zerados: prévia linha a linha.
  await page.goto('/configuracoes/importar');
  await openImportSource(page, /^Planilha/);
  await page
    .getByLabel('Ou cole a planilha aqui (com a linha de cabeçalho)')
    .fill(
      'Jogo;Zerado em;Plataforma;Modo;Nota;Observação\nFarol de Vidro;15/03/2023;Steam;Solo;9;Final bom\nVale das Lanternas;05/2022;PS5;Coop local;8;\nCódigo Safira;2019;PC;Solo;7;\nIlha dos Faróis;31/02/2020;PC;Solo;6;Data impossível',
    );
  await page.getByRole('button', { name: 'Ler o texto colado' }).click();
  await page.getByRole('button', { name: 'Ver a prévia' }).click();
  await expect(page.getByLabel('Prévia das conclusões')).toBeVisible();
  await shot(page, project, '145-importar-zerados-previa');
});

/** Fase 12.1A: importação que liga os jogos de verdade — resumo antes e depois da busca no IGDB. */
test('prints da Fase 12.1 (importação com IGDB)', async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  const fixture = uniqueIgdbFixture();
  const user = await readyUser(project === 'mobile' ? 'prim' : 'prid');
  await signIn(page, user);
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();

  await page.goto('/configuracoes/importar');
  await openImportSource(page, /^Playnite/);
  await page.getByLabel('Arquivo do Playnite').setInputFiles(fixture.file);
  await page.getByRole('button', { name: 'Enviar 30 jogos para revisão' }).click();
  await expect(page.getByLabel('Resumo da importação')).toContainText('30 sem par');
  await page.getByLabel('Resumo da importação').scrollIntoViewIfNeeded();
  await shot(page, project, '150-igdb-antes');

  await page.getByRole('button', { name: 'Procurar no IGDB os 30 jogos sem par' }).click();
  await expect(page.getByText(/a busca no IGDB terminou/)).toBeVisible({ timeout: 90_000 });
  await expect(page.getByLabel('Resumo da importação')).toContainText('15 já ligados');
  await page.getByLabel('Resumo da importação').scrollIntoViewIfNeeded();
  await shot(page, project, '151-igdb-depois');

  await page.getByRole('tab', { name: 'Sugestões' }).click();
  await expect(page.getByRole('group', { name: /Comparar .* com o IGDB/ }).first()).toBeVisible();
  await page.getByRole('tab', { name: 'Sugestões' }).scrollIntoViewIfNeeded();
  await shot(page, project, '152-igdb-lado-a-lado');
});
