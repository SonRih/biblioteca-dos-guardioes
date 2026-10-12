import { strFromU8, unzipSync } from 'fflate';
import { beforeAll, describe, expect, it } from 'vitest';

import type { ExportDocument } from '../_shared/export-files.ts';
import { admin, callFunction, createUser, localEnv, TINY_WEBP, type TestUser } from './helpers.ts';

/**
 * Edge Functions de LGPD contra o Supabase local: o usuário A nunca exporta
 * nem exclui dados de B; o id vem só do token.
 */

async function giveAvatar(user: TestUser): Promise<string> {
  const path = `${user.id}/avatar/rosto.webp`;
  const upload = await user.client.storage
    .from('avatars')
    .upload(path, new Blob([TINY_WEBP], { type: 'image/webp' }), { contentType: 'image/webp' });
  if (upload.error) {
    throw upload.error;
  }
  return path;
}

describe('export-data', () => {
  let a: TestUser;
  let b: TestUser;

  beforeAll(async () => {
    a = await createUser('expa');
    b = await createUser('expb');
    await giveAvatar(a);
    await giveAvatar(b);
  });

  it('sem token, recusa', async () => {
    const response = await callFunction('export-data');
    expect(response.status).toBe(401);
  });

  it('exporta só os dados de quem chama, mesmo pedindo os de outro', async () => {
    const response = await callFunction('export-data', { token: a.token, body: { user_id: b.id } });
    expect(response.status).toBe(200);

    const download = await fetch(`${localEnv().url}${String(response.body.downloadPath)}`);
    expect(download.status).toBe(200);
    const files = unzipSync(new Uint8Array(await download.arrayBuffer()));
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining([
        'LEIA-ME.txt',
        'dados.json',
        'csv/conta.csv',
        'csv/profiles.csv',
        'csv/arquivos_storage.csv',
      ]),
    );

    const json = files['dados.json'];
    expect(json).toBeDefined();
    const text = strFromU8(json ?? new Uint8Array());
    const doc = JSON.parse(text) as ExportDocument;
    expect(doc.user_id).toBe(a.id);
    expect(doc.account.email).toBe(a.email);
    expect(doc.storage_files.map((file) => file.path)).toEqual([`${a.id}/avatar/rosto.webp`]);
    expect(text).not.toContain(b.id);
    expect(text).not.toContain(b.email);
  });

  it('registra o pedido, visível só para o dono', async () => {
    const own = await a.client.from('data_requests').select('type, status, export_path');
    expect(own.data).toEqual([expect.objectContaining({ type: 'EXPORT', status: 'DONE' })]);

    const other = await b.client.from('data_requests').select('id').eq('user_id', a.id);
    expect(other.data).toEqual([]);
  });

  it('limita exportações seguidas', async () => {
    const response = await callFunction('export-data', { token: a.token });
    expect(response.status).toBe(429);
  });
});

describe('delete-account', () => {
  let a: TestUser;
  let b: TestUser;
  let avatarB: string;

  beforeAll(async () => {
    a = await createUser('dela');
    b = await createUser('delb');
    await giveAvatar(a);
    avatarB = await giveAvatar(b);
  });

  it('sem token, recusa', async () => {
    const response = await callFunction('delete-account', { body: { confirmUsername: 'x' } });
    expect(response.status).toBe(401);
  });

  it('exige digitar o próprio username', async () => {
    const response = await callFunction('delete-account', {
      token: a.token,
      body: { confirmUsername: 'outro_nome', password: a.password },
    });
    expect(response.body.error).toBe('confirmation_mismatch');
  });

  it('B não exclui A, nem informando o username de A', async () => {
    const response = await callFunction('delete-account', {
      token: b.token,
      body: { confirmUsername: a.username, password: b.password },
    });
    expect(response.body.error).toBe('confirmation_mismatch');
    const stillThere = await admin().auth.admin.getUserById(a.id);
    expect(stillThere.data.user?.id).toBe(a.id);
  });

  it('senha errada não passa na reautenticação', async () => {
    const response = await callFunction('delete-account', {
      token: a.token,
      body: { confirmUsername: a.username, password: 'errada999' },
    });
    expect(response.body.error).toBe('reauthentication_failed');
  });

  it('com confirmação e senha, apaga arquivos, dados e a conta; B fica intacto', async () => {
    const response = await callFunction('delete-account', {
      token: a.token,
      body: { confirmUsername: a.username.toUpperCase(), password: a.password },
    });
    expect(response.status).toBe(200);

    const service = admin();
    expect((await service.auth.admin.getUserById(a.id)).data.user).toBeNull();
    expect((await service.from('profiles').select('id').eq('id', a.id)).data).toEqual([]);
    expect((await service.storage.from('avatars').list(`${a.id}/avatar`)).data).toEqual([]);

    const proof = await service.from('data_requests').select('type, status').eq('user_id', a.id);
    expect(proof.data).toEqual([{ type: 'DELETE_ACCOUNT', status: 'DONE' }]);

    expect((await service.from('profiles').select('id').eq('id', b.id)).data).toHaveLength(1);
    const files = await service.storage.from('avatars').list(`${b.id}/avatar`);
    expect(files.data?.map((file) => `${b.id}/avatar/${file.name}`)).toEqual([avatarB]);
  });

  it('login recente dispensa a senha (contas só com Google)', async () => {
    const fresh = await createUser('delc');
    const response = await callFunction('delete-account', {
      token: fresh.token,
      body: { confirmUsername: fresh.username },
    });
    expect(response.status).toBe(200);
  });
});

describe('purge-trash', () => {
  it('recusa sem o segredo ou com segredo errado', async () => {
    expect((await callFunction('purge-trash')).status).toBe(401);
    expect(
      (await callFunction('purge-trash', { headers: { 'x-purge-secret': 'x'.repeat(64) } })).status,
    ).toBe(401);
  });

  it('apaga arquivo e linha vencidos, mantém o que está no prazo', async () => {
    const owner = await createUser('purg');
    const service = admin();
    const game = await service
      .from('games')
      .insert({ title: 'Jogo do expurgo' })
      .select('id')
      .single();
    const userGameId =
      '01920000-0000-7000-8000-' + Date.now().toString(16).padStart(12, '0').slice(-12);
    // server_seq, visibility e storage_path são definidos pelos triggers; os tipos gerados os exigem.
    await service.from('user_games').insert({
      id: userGameId,
      user_id: owner.id,
      game_id: game.data?.id ?? '',
      server_seq: 0,
      visibility: 'PRIVATE',
    });

    const ids = [
      '01920000-0000-7000-8001-' + Date.now().toString(16).padStart(12, '0').slice(-12),
      '01920000-0000-7000-8002-' + Date.now().toString(16).padStart(12, '0').slice(-12),
    ];
    for (const id of ids) {
      const inserted = await service
        .from('captures')
        .insert({
          id,
          user_id: owner.id,
          user_game_id: userGameId,
          mime_type: 'image/webp',
          size_bytes: TINY_WEBP.length,
          date_precision: 'UNKNOWN',
          server_seq: 0,
          visibility: 'PRIVATE',
          storage_path: '',
        })
        .select('storage_path')
        .single();
      await owner.client.storage
        .from('captures')
        .upload(inserted.data?.storage_path ?? '', new Blob([TINY_WEBP], { type: 'image/webp' }), {
          contentType: 'image/webp',
        });
    }
    const old = new Date(Date.now() - 31 * 24 * 3600 * 1000).toISOString();
    const recent = new Date(Date.now() - 29 * 24 * 3600 * 1000).toISOString();
    await service
      .from('captures')
      .update({ deleted_at: old, deleted_batch_id: ids[0] })
      .eq('id', ids[0] ?? '');
    await service
      .from('captures')
      .update({ deleted_at: recent, deleted_batch_id: ids[1] })
      .eq('id', ids[1] ?? '');

    const response = await callFunction('purge-trash', {
      headers: { 'x-purge-secret': localEnv().purgeSecret },
    });
    expect(response.status).toBe(200);

    const remaining = await service.from('captures').select('id').in('id', ids);
    expect(remaining.data?.map((row) => row.id)).toEqual([ids[1]]);
    const files = await service.storage.from('captures').list(`${owner.id}/captures`);
    expect(files.data?.map((file) => file.name)).toEqual([`${ids[1] ?? ''}.webp`]);
  });
});
