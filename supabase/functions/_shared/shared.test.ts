import { strFromU8 } from 'fflate';
import { describe, expect, it } from 'vitest';

import { bearerToken, decodeJwtPayload, isRecentLogin, safeEqual } from './auth.ts';
import { buildExportFiles, toCsv, type ExportDocument } from './export-files.ts';
import { allowedOrigins, corsHeaders } from './http.ts';

function jwt(payload: object): string {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'HS256' })}.${encode(payload)}.assinatura`;
}

describe('toCsv', () => {
  it('escapa aspas, vírgulas e quebras de linha', () => {
    const csv = toCsv([{ titulo: 'Zelda, "BotW"', nota: 'linha 1\nlinha 2' }]);
    expect(csv).toBe('﻿titulo,nota\r\n"Zelda, ""BotW""","linha 1\nlinha 2"\r\n');
  });

  it('neutraliza fórmulas de planilha (CSV injection)', () => {
    const csv = toCsv([{ a: '=HYPERLINK("x")', b: '+1', c: '-2', d: '@SUM(A1)', e: 'normal' }]);
    expect(csv).toContain(`"'=HYPERLINK(""x"")",'+1,'-2,'@SUM(A1),normal`);
  });

  it('une colunas de linhas diferentes e serializa objetos', () => {
    const csv = toCsv([{ a: 1 }, { b: { x: true }, a: null }]);
    expect(csv).toBe('﻿a,b\r\n1,\r\n,"{""x"":true}"\r\n');
  });
});

describe('buildExportFiles', () => {
  it('gera JSON, um CSV por tabela, conta, arquivos do Storage e LEIA-ME', () => {
    const doc: ExportDocument = {
      format_version: 1,
      generated_at: '2026-10-13T00:00:00Z',
      user_id: 'u1',
      account: { email: 'a@teste.local' },
      tables: { profiles: [{ id: 'u1', username: 'alice' }], user_games: [] },
      storage_files: [{ bucket: 'avatars', path: 'u1/avatar/a.webp' }],
    };
    const files = buildExportFiles(doc);

    expect(Object.keys(files).sort()).toEqual([
      'LEIA-ME.txt',
      'csv/arquivos_storage.csv',
      'csv/conta.csv',
      'csv/profiles.csv',
      'csv/user_games.csv',
      'dados.json',
    ]);
    const json = files['dados.json'];
    expect(json && (JSON.parse(strFromU8(json)) as ExportDocument).user_id).toBe('u1');
  });
});

describe('auth', () => {
  it('extrai o bearer token', () => {
    const request = new Request('http://x', { headers: { authorization: 'Bearer abc.def.ghi' } });
    expect(bearerToken(request)).toBe('abc.def.ghi');
    expect(bearerToken(new Request('http://x'))).toBeNull();
  });

  it('considera recente só o login dentro da janela (claim amr)', () => {
    const now = 1_000_000;
    const recent = decodeJwtPayload(jwt({ amr: [{ method: 'password', timestamp: now - 60 }] }));
    const old = decodeJwtPayload(jwt({ amr: [{ method: 'password', timestamp: now - 3600 }] }));
    const mixed = decodeJwtPayload(
      jwt({
        amr: [
          { method: 'oauth', timestamp: now - 9999 },
          { method: 'otp', timestamp: now - 30 },
        ],
      }),
    );

    expect(isRecentLogin(recent, now, 600)).toBe(true);
    expect(isRecentLogin(old, now, 600)).toBe(false);
    expect(isRecentLogin(mixed, now, 600)).toBe(true);
    expect(isRecentLogin(decodeJwtPayload(jwt({})), now, 600)).toBe(false);
    expect(isRecentLogin(decodeJwtPayload('lixo'), now, 600)).toBe(false);
  });

  it('compara segredos sem atalho', () => {
    expect(safeEqual('segredo', 'segredo')).toBe(true);
    expect(safeEqual('segredo', 'segredO')).toBe(false);
    expect(safeEqual('segredo', 'segredo-mais-longo')).toBe(false);
    expect(safeEqual('', '')).toBe(true);
  });
});

describe('CORS', () => {
  it('libera só origens do app', () => {
    const origins = allowedOrigins('http://127.0.0.1:3000');
    const ok = corsHeaders(
      new Request('http://x', { headers: { origin: 'http://127.0.0.1:3000' } }),
      origins,
    );
    const evil = corsHeaders(
      new Request('http://x', { headers: { origin: 'https://malicioso.example' } }),
      origins,
    );

    expect(ok['access-control-allow-origin']).toBe('http://127.0.0.1:3000');
    expect(evil['access-control-allow-origin']).toBeUndefined();
  });
});
