import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';

import type { Page, TestInfo } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

const MAILPIT = 'http://127.0.0.1:54324';

let status: Record<string, string> | undefined;

/** URL e chaves do Supabase local (`supabase status`). */
export function localSupabase(): { url: string; serviceKey: string } {
  if (!status) {
    const output = execSync('pnpm exec supabase status -o json', { encoding: 'utf8' });
    status = JSON.parse(output.slice(output.indexOf('{'))) as Record<string, string>;
  }
  const url = status.API_URL;
  const serviceKey = status.SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error('Supabase local não está rodando (pnpm exec supabase start).');
  }
  return { url, serviceKey };
}

export function newUser(prefix: string) {
  const suffix = randomUUID().replace(/-/g, '').slice(0, 8);
  return {
    email: `${prefix}-${suffix}@e2e.local`,
    username: `${prefix}_${suffix}`,
    displayName: 'Ana Guardiã',
    password: 'senhaE2e123',
  };
}

/** Link de confirmação do e-mail mais recente enviado ao endereço (Mailpit). */
export async function confirmationLink(email: string): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const list = (await (await fetch(`${MAILPIT}/api/v1/messages?limit=50`)).json()) as {
      messages: { ID: string; To: { Address: string }[] }[];
    };
    const message = list.messages.find((item) => item.To.some((to) => to.Address === email));
    if (message) {
      const detail = (await (await fetch(`${MAILPIT}/api/v1/message/${message.ID}`)).json()) as {
        HTML: string;
      };
      const href = /href="([^"]+verify[^"]+)"/.exec(detail.HTML)?.[1];
      if (href) {
        return href.replace(/&amp;/g, '&');
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`E-mail de confirmação não chegou para ${email}`);
}

/** Coloca um jogo na lixeira do usuário (não há tela de biblioteca ainda). */
export async function seedTrash(username: string): Promise<void> {
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const profile = await admin.from('profiles').select('id').eq('username', username).single();
  const game = await admin.from('games').insert({ title: 'Hollow Knight' }).select('id').single();
  if (profile.error || game.error) {
    throw new Error('falha ao preparar a lixeira');
  }
  const id = `01920000-0000-7000-8000-${randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const inserted = await admin.from('user_games').insert({
    id,
    user_id: profile.data.id,
    game_id: game.data.id,
    server_seq: 0,
    visibility: 'PRIVATE',
  });
  const trashed = await admin
    .from('user_games')
    .update({
      deleted_at: new Date(Date.now() - 3 * 86_400_000).toISOString(),
      deleted_batch_id: id,
    })
    .eq('id', id);
  if (inserted.error || trashed.error) {
    throw new Error('falha ao preparar a lixeira');
  }
}

/** Imagem de avatar gerada no próprio navegador (sem arquivos de terceiros). */
export async function makeAvatarPng(page: Page): Promise<Buffer> {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('sem canvas');
    }
    const gradient = context.createLinearGradient(0, 0, 640, 480);
    gradient.addColorStop(0, '#f0a63a');
    gradient.addColorStop(1, '#3a2a12');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 640, 480);
    context.fillStyle = '#0c0c0e';
    context.font = 'bold 200px Georgia';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('AG', 320, 250);
    return canvas.toDataURL('image/png');
  });
  return Buffer.from(dataUrl.split(',')[1] ?? '', 'base64');
}

/** Print do relatório (docs/relatorios/img), só com E2E_SCREENSHOTS=1. */
export async function capture(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.E2E_SCREENSHOTS !== '1') {
    return;
  }
  mkdirSync('docs/relatorios/img', { recursive: true });
  await page.screenshot({
    path: `docs/relatorios/img/${name}-${testInfo.project.name}.png`,
    fullPage: true,
    animations: 'disabled',
  });
}

/**
 * Usuário confirmado e com onboarding concluído, criado direto no Auth local
 * (para fluxos que não testam o cadastro).
 */
export async function readyUser(prefix: string) {
  const user = newUser(prefix);
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const created = await admin.auth.admin.createUser({
    email: user.email,
    password: user.password,
    email_confirm: true,
    user_metadata: { username: user.username, display_name: user.displayName },
  });
  if (created.error) {
    throw new Error('falha ao criar o usuário');
  }
  const settings = await admin
    .from('user_settings')
    .update({ onboarding_completed_at: new Date().toISOString() })
    .eq('user_id', created.data.user.id);
  if (settings.error) {
    throw new Error('falha ao concluir o onboarding');
  }
  return user;
}

export async function signIn(page: Page, user: { email: string; password: string }) {
  await page.goto('/entrar');
  await page.getByLabel('E-mail').fill(user.email);
  await page.getByLabel('Senha').fill(user.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

/** Jogo do catálogo criado pela curadoria (service role), para testar o vínculo. */
export async function seedCatalogGame(title: string): Promise<void> {
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { error } = await admin
    .from('games')
    .insert({ title, first_release_on: '2024-01-01', first_release_precision: 'YEAR' });
  if (error) {
    throw new Error('falha ao criar o jogo do catálogo');
  }
}

/** UUID v7 (as tabelas da jornada exigem). */
export function uuidv7(): string {
  const hex = Date.now().toString(16).padStart(12, '0') + randomUUID().replace(/-/g, '').slice(12);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-7${hex.slice(13, 16)}-${((parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80).toString(16)}${hex.slice(18, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Estatísticas (Fase 6): dois jogos com sessões de ontem, um na Steam (2 h) e
 * outro no PlayStation (1 h), para o filtro de plataforma mudar os números.
 */
export async function seedStatsUser(username: string): Promise<void> {
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const must = <T>(result: { data: T; error: unknown }, what: string): NonNullable<T> => {
    if (result.error || result.data === null || result.data === undefined) {
      throw new Error(`falha: ${what} (${JSON.stringify(result.error)})`);
    }
    return result.data;
  };
  const profile = must(
    await admin.from('profiles').select('id').eq('username', username).single(),
    'perfil',
  );
  const platforms = new Map(
    must(await admin.from('platforms').select('id, slug'), 'plataformas').map((p) => [
      p.slug,
      p.id,
    ]),
  );
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  for (const [title, slug, hours] of [
    ['Ilha das Horas', 'steam', 2],
    ['Torre do Console', 'playstation', 1],
  ] as const) {
    const game = must(
      await admin.from('games').insert({ title, owner_user_id: profile.id }).select('id').single(),
      'jogo',
    );
    const userGameId = uuidv7();
    must(
      await admin
        .from('user_games')
        .insert({
          id: userGameId,
          user_id: profile.id,
          game_id: game.id,
          status: 'PLAYING',
          visibility: 'PRIVATE',
        })
        .select('id')
        .single(),
      'biblioteca',
    );
    must(
      await admin
        .from('game_sessions')
        .insert({
          id: uuidv7(),
          user_id: profile.id,
          user_game_id: userGameId,
          local_date: yesterday,
          tz: 'America/Sao_Paulo',
          duration_seconds: hours * 3600,
          platform_id: platforms.get(slug) ?? null,
        })
        .select('id')
        .single(),
      'sessão',
    );
  }
}

/** Torna o perfil, a biblioteca, um jogo e as estatísticas públicos (Fase 6C). */
export async function makeStatsPublic(username: string, title: string): Promise<void> {
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const profile = await admin.from('profiles').select('id').eq('username', username).single();
  if (profile.error) {
    throw new Error('falha: perfil');
  }
  const settings = await admin
    .from('user_settings')
    .update({
      profile_visibility: 'PUBLIC',
      library_visibility: 'PUBLIC',
      stats_visibility: 'PUBLIC',
    })
    .eq('user_id', profile.data.id);
  const game = await admin
    .from('games')
    .select('id')
    .eq('owner_user_id', profile.data.id)
    .eq('title', title)
    .single();
  if (settings.error || game.error) {
    throw new Error('falha: visibilidade');
  }
  const item = await admin
    .from('user_games')
    .update({ visibility: 'PUBLIC' })
    .eq('game_id', game.data.id);
  if (item.error) {
    throw new Error('falha: jogo público');
  }
}

const IGDB_HADES = '777001';

/** Jogo de catálogo com a referência do IGDB que a Steam simulada mapeia para o appid 1000001. */
export async function seedSteamCatalogGame(): Promise<void> {
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const existing = await admin
    .from('game_external_refs')
    .select('id')
    .eq('source', 'IGDB')
    .eq('external_id', IGDB_HADES)
    .maybeSingle();
  if (existing.data) return;
  const game = await admin.from('games').insert({ title: 'Hades Simulado' }).select('id').single();
  if (game.error) throw new Error('falha ao criar o jogo do catálogo');
  const ref = await admin
    .from('game_external_refs')
    .insert({ game_id: game.data.id, source: 'IGDB', external_id: IGDB_HADES });
  if (ref.error) throw new Error('falha ao criar a referência do IGDB');
}

/**
 * Tela Importar (assistente da 13E): sem fontes, primeiro se escolhe a fonte; com fontes, o modo
 * detalhado já mostra tudo. Espera o carregamento e clica no cartão só se ele estiver lá.
 */
export async function openImportSource(page: Page, name: RegExp): Promise<void> {
  await page.getByRole('list', { name: 'Passos da importação' }).waitFor();
  await page.getByText('Carregando suas fontes…').waitFor({ state: 'detached' });
  const card = page
    .getByRole('list', { name: 'Escolha de onde trazer seus jogos' })
    .getByRole('button', { name });
  if (await card.count()) {
    await card.click();
    return;
  }
  // Com alguma fonte conectada, a central abre o formulário de cada uma pelo botão dela.
  const label = name.test('Planilha')
    ? /^Enviar (outra )?planilha$/
    : name.test('Playnite')
      ? /^Enviar arquivo/
      : /^Conectar$/;
  await page.getByRole('button', { name: label }).click();
}

/**
 * Conclusões "do passado" como a importação da planilha as grava (Fase 14.2C): Just Cause 3 em
 * 26/01/2026 (6 h 20) e de novo em 10/02/2026 (5 h), Alan Wake em 31/01/2026 (co-op online).
 */
export async function seedPastCompletions(username: string): Promise<void> {
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const must = <T>(result: { data: T; error: unknown }, what: string): NonNullable<T> => {
    if (result.error || result.data === null || result.data === undefined) {
      throw new Error(`falha: ${what} (${JSON.stringify(result.error)})`);
    }
    return result.data;
  };
  const profile = must(
    await admin.from('profiles').select('id').eq('username', username).single(),
    'perfil',
  );
  const rows = [
    [
      'Just Cause 3',
      [
        ['2026-01-26', 22_800, 'SOLO'],
        ['2026-02-10', 18_000, 'SOLO'],
      ],
    ],
    ['Alan Wake', [['2026-01-31', 18_000, 'COOP_ONLINE']]],
  ] as const;
  for (const [title, completions] of rows) {
    const game = must(
      await admin.from('games').insert({ title, owner_user_id: profile.id }).select('id').single(),
      'jogo',
    );
    const userGameId = uuidv7();
    must(
      await admin
        .from('user_games')
        .insert({
          id: userGameId,
          user_id: profile.id,
          game_id: game.id,
          status: 'BACKLOG',
          visibility: 'PRIVATE',
        })
        .select('id')
        .single(),
      'biblioteca',
    );
    for (const [day, seconds, mode] of completions) {
      must(
        await admin
          .from('game_completions')
          .insert({
            id: uuidv7(),
            user_id: profile.id,
            user_game_id: userGameId,
            completed_on: day,
            date_precision: 'DAY',
            origin: 'IMPORT',
            duration_seconds: seconds,
            mode,
          })
          .select('id')
          .single(),
        'conclusão',
      );
    }
  }
}

/**
 * Uma importação grande como a planilha a deixa (Fase 14.2D): `count` jogos `IMPORT` Na fila, cada um com
 * uma conclusão solo (data de dia, sem nota nem tempo) e o companheiro "Gih".
 */
export async function seedImportedBatch(username: string, count: number): Promise<void> {
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const must = <T>(result: { data: T; error: unknown }, what: string): NonNullable<T> => {
    if (result.error || result.data === null || result.data === undefined) {
      throw new Error(`falha: ${what} (${JSON.stringify(result.error)})`);
    }
    return result.data;
  };
  const profile = must(
    await admin.from('profiles').select('id').eq('username', username).single(),
    'perfil',
  );
  for (let index = 1; index <= count; index += 1) {
    const title = `Importado ${String(index).padStart(2, '0')}`;
    const game = must(
      await admin.from('games').insert({ title, owner_user_id: profile.id }).select('id').single(),
      'jogo',
    );
    const userGameId = uuidv7();
    must(
      await admin
        .from('user_games')
        .insert({
          id: userGameId,
          user_id: profile.id,
          game_id: game.id,
          status: 'BACKLOG',
          visibility: 'PRIVATE',
          origin: 'IMPORT',
        })
        .select('id')
        .single(),
      'biblioteca',
    );
    const completionId = uuidv7();
    must(
      await admin
        .from('game_completions')
        .insert({
          id: completionId,
          user_id: profile.id,
          user_game_id: userGameId,
          completed_on: '2026-01-15',
          date_precision: 'DAY',
          origin: 'IMPORT',
          mode: 'SOLO',
        })
        .select('id')
        .single(),
      'conclusão',
    );
    // Biblioteca de antes da 14.6 (ADR-083): a conclusão já leva a Concluído; o lote volta a
    // "Na fila" para a revisão ter o que corrigir.
    must(
      await admin
        .from('user_games')
        .update({ status: 'BACKLOG' })
        .eq('id', userGameId)
        .select('id')
        .single(),
      'status antigo',
    );
    must(
      await admin
        .from('completion_participants')
        .insert({
          id: uuidv7(),
          user_id: profile.id,
          completion_id: completionId,
          kind: 'GUEST',
          display_name: 'Gih',
          origin: 'IMPORT',
        })
        .select('id')
        .single(),
      'companheiro',
    );
  }
}

/** Um jogo sem nota do dono com duas conclusões notas 7 e 5 (Fase 14.2B: média das conclusões). */
export async function seedRatedCompletions(username: string, title: string): Promise<string> {
  const { url, serviceKey } = localSupabase();
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const must = <T>(result: { data: T; error: unknown }, what: string): NonNullable<T> => {
    if (result.error || result.data === null || result.data === undefined) {
      throw new Error(`falha: ${what} (${JSON.stringify(result.error)})`);
    }
    return result.data;
  };
  const profile = must(
    await admin.from('profiles').select('id').eq('username', username).single(),
    'perfil',
  );
  const game = must(
    await admin.from('games').insert({ title, owner_user_id: profile.id }).select('id').single(),
    'jogo',
  );
  const userGameId = uuidv7();
  must(
    await admin
      .from('user_games')
      .insert({
        id: userGameId,
        user_id: profile.id,
        game_id: game.id,
        status: 'BACKLOG',
        visibility: 'PRIVATE',
        origin: 'IMPORT',
      })
      .select('id')
      .single(),
    'biblioteca',
  );
  for (const [day, rating] of [
    ['2026-01-26', 7],
    ['2026-02-10', 5],
  ] as const) {
    must(
      await admin
        .from('game_completions')
        .insert({
          id: uuidv7(),
          user_id: profile.id,
          user_game_id: userGameId,
          completed_on: day,
          date_precision: 'DAY',
          origin: 'IMPORT',
          rating,
        })
        .select('id')
        .single(),
      'conclusão',
    );
  }
  return userGameId;
}
