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
