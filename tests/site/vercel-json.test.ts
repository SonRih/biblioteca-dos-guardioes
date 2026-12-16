import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { buildCsp } from '../../vite.config';

interface VercelConfig {
  rewrites: { source: string; destination: string }[];
  headers: { source: string; headers: { key: string; value: string }[] }[];
}

const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as VercelConfig;
const global = config.headers.find((entry) => entry.source === '/(.*)');
const header = (key: string) => global?.headers.find((item) => item.key === key)?.value;

function directives(csp: string): Map<string, string[]> {
  return new Map(
    csp
      .split(';')
      .map((part) => part.trim().split(/\s+/))
      .filter((tokens): tokens is [string, ...string[]] => tokens.length > 0 && tokens[0] !== '')
      .map(([name, ...values]) => [name, values]),
  );
}

describe('vercel.json', () => {
  it('reescreve rotas da SPA para o index.html', () => {
    expect(config.rewrites).toEqual([{ source: '/(.*)', destination: '/index.html' }]);
  });

  it('CSP estrita no cabeçalho', () => {
    const csp = directives(header('Content-Security-Policy') ?? '');
    expect(csp.get('default-src')).toEqual(["'self'"]);
    expect(csp.get('script-src')).toEqual(["'self'"]);
    expect(csp.get('style-src')).toEqual(["'self'"]);
    expect(csp.get('object-src')).toEqual(["'none'"]);
    expect(csp.get('frame-ancestors')).toEqual(["'none'"]);
    expect(csp.get('base-uri')).toEqual(["'self'"]);
    expect(csp.get('connect-src')).toEqual([
      "'self'",
      'https://*.supabase.co',
      'wss://*.supabase.co',
    ]);
    // Capas por URL externa (ADR-040): imagens https de qualquer host.
    expect(csp.get('img-src')).toEqual(["'self'", 'data:', 'blob:', 'https:']);
    expect(csp.get('worker-src')).toEqual(["'self'"]);
    expect(csp.has('upgrade-insecure-requests')).toBe(true);
    // Nada de fontes inseguras.
    expect(header('Content-Security-Policy')).not.toMatch(/unsafe-inline|unsafe-eval|\*\s|'\*'/);
  });

  it.each([
    ['X-Content-Type-Options', 'nosniff'],
    ['X-Frame-Options', 'DENY'],
    ['Referrer-Policy', 'strict-origin-when-cross-origin'],
    ['Cross-Origin-Opener-Policy', 'same-origin'],
  ])('%s = %s', (key, value) => {
    expect(header(key)).toBe(value);
  });

  it('HSTS de 2 anos com subdomínios', () => {
    expect(header('Strict-Transport-Security')).toBe(
      'max-age=63072000; includeSubDomains; preload',
    );
  });

  it('Permissions-Policy desliga câmera, microfone, localização e pagamento', () => {
    const value = header('Permissions-Policy') ?? '';
    for (const feature of ['camera=()', 'microphone=()', 'geolocation=()', 'payment=()']) {
      expect(value).toContain(feature);
    }
  });

  it('sw.js nunca fica em cache (ADR-059)', () => {
    const worker = config.headers.find((entry) => entry.source === '/sw.js');
    expect(worker?.headers).toContainEqual({
      key: 'Cache-Control',
      value: 'no-cache, no-store, must-revalidate',
    });
    expect(worker?.headers).toContainEqual({ key: 'Service-Worker-Allowed', value: '/' });
  });

  it('assets com hash têm cache imutável', () => {
    const assets = config.headers.find((entry) => entry.source === '/assets/(.*)');
    expect(assets?.headers).toEqual([
      { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
    ]);
  });
});

describe('CSP do build (meta)', () => {
  it('restringe conexões e imagens à URL exata do Supabase do ambiente', () => {
    const csp = directives(buildCsp('https://abcdefgh.supabase.co'));
    expect(csp.get('connect-src')).toEqual([
      "'self'",
      'https://abcdefgh.supabase.co',
      'wss://abcdefgh.supabase.co',
    ]);
    expect(csp.get('img-src')).toEqual([
      "'self'",
      'data:',
      'blob:',
      'https:',
      'https://abcdefgh.supabase.co',
    ]);
    expect(csp.get('script-src')).toEqual(["'self'"]);
    expect(csp.get('worker-src')).toEqual(["'self'"]);
  });

  it('funciona com o Supabase local', () => {
    const csp = directives(buildCsp('http://127.0.0.1:54321'));
    expect(csp.get('connect-src')).toEqual([
      "'self'",
      'http://127.0.0.1:54321',
      'ws://127.0.0.1:54321',
    ]);
  });
});
