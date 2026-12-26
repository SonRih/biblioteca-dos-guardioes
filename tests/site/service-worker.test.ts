import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import { describe, expect, it, vi } from 'vitest';

import { buildServiceWorker } from '../../vite.config';

const TEMPLATE = readFileSync('sw/sw.template.js', 'utf8');
const FILES = [
  { path: 'index.html', content: Buffer.from('<html></html>') },
  { path: 'assets/app-abc123.js', content: Buffer.from('js') },
  { path: 'assets/app-abc123.css', content: Buffer.from('css') },
  { path: 'favicon.svg', content: Buffer.from('svg') },
  { path: 'sw.js', content: Buffer.from('antigo') },
];

type Handler = (event: Record<string, unknown>) => void;

/** Executa o worker gerado num "self" simulado e devolve os handlers e os espiões. */
function boot() {
  const handlers = new Map<string, Handler>();
  const cache = {
    addAll: vi.fn(() => Promise.resolve()),
    put: vi.fn(() => Promise.resolve()),
  };
  const caches = {
    open: vi.fn(() => Promise.resolve(cache)),
    match: vi.fn((): Promise<unknown> => Promise.resolve(undefined)),
    keys: vi.fn(() => Promise.resolve(['bdg-shell-velho', 'outro-cache'])),
    delete: vi.fn(() => Promise.resolve(true)),
  };
  const fetchSpy = vi.fn((): Promise<unknown> => Promise.resolve({ ok: true, clone: () => ({}) }));
  const self = {
    location: { origin: 'https://app.teste' },
    addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn(() => Promise.resolve()) },
  };
  const source = buildServiceWorker(TEMPLATE, FILES);
  vm.runInNewContext(source, { self, caches, fetch: fetchSpy, URL, Promise });
  return { handlers, caches, cache, fetchSpy, self, source };
}

function fetchEvent(url: string, init: { method?: string; mode?: string } = {}) {
  const respondWith = vi.fn();
  return {
    event: {
      request: { url, method: init.method ?? 'GET', mode: init.mode ?? 'no-cors' },
      respondWith,
    },
    respondWith,
  };
}

describe('service worker do app shell (ADR-059)', () => {
  it('pré-cache: só os arquivos do build, sem o próprio sw.js nem mapas', () => {
    const { source } = boot();
    expect(source).toContain('"/index.html"');
    expect(source).toContain('"/assets/app-abc123.js"');
    expect(source).not.toContain('"/sw.js"');
    expect(source).not.toContain('__PRECACHE__');
    expect(source).not.toContain('__VERSION__');
  });

  it('pré-cache: artes e 3D ficam de fora, só entram quando usados', () => {
    const heavy = ['assets/roupa-abc.bin', 'assets/Turntable-abc.js', 'assets/arte-abc.webp'];
    const source = buildServiceWorker(TEMPLATE, [
      ...FILES,
      ...heavy.map((path) => ({ path, content: Buffer.from('x') })),
    ]);
    for (const path of heavy) expect(source).not.toContain(path);
  });

  it('a versão muda quando o conteúdo muda', () => {
    const one = buildServiceWorker(TEMPLATE, FILES);
    const two = buildServiceWorker(TEMPLATE, [
      ...FILES,
      { path: 'assets/novo.js', content: Buffer.from('x') },
    ]);
    const version = (source: string) => /const VERSION = '([0-9a-f]{12})'/.exec(source)?.[1];
    expect(version(one)).toBeDefined();
    expect(version(one)).not.toEqual(version(two));
  });

  it('não define skipWaiting automático: a versão nova espera o clique', () => {
    const { handlers, self } = boot();
    const waitUntil = vi.fn();
    handlers.get('install')?.({ waitUntil });
    expect(self.skipWaiting).not.toHaveBeenCalled();
    handlers.get('message')?.({ data: { type: 'SKIP_WAITING' } });
    expect(self.skipWaiting).toHaveBeenCalledTimes(1);
  });

  it('nunca intercepta API: outra origem, caminhos de API e métodos diferentes de GET', () => {
    const { handlers } = boot();
    const handle = handlers.get('fetch');
    const cases = [
      fetchEvent('https://abc.supabase.co/rest/v1/user_games'),
      fetchEvent('https://abc.supabase.co/storage/v1/object/captures/x.webp'),
      fetchEvent('https://abc.supabase.co/functions/v1/catalog-search'),
      fetchEvent('https://app.teste/rest/v1/user_games'),
      fetchEvent('https://app.teste/auth/v1/token'),
      fetchEvent('https://app.teste/functions/v1/x'),
      fetchEvent('https://app.teste/storage/v1/x'),
      fetchEvent('https://app.teste/assets/app-abc123.js', { method: 'POST' }),
      fetchEvent('https://capas.externas/capa.jpg'),
    ];
    for (const item of cases) {
      handle?.(item.event);
      expect(item.respondWith).not.toHaveBeenCalled();
    }
  });

  it('o código do worker não menciona o Supabase nem rotas de dados do usuário para guardar', () => {
    const { source } = boot();
    expect(source).not.toMatch(/supabase\.co|user_games|Authorization/i);
    // Só `cache.put` de respostas de /assets/ e do pré-cache.
    expect((source.match(/cache\.put/g) ?? []).length).toBe(1);
  });

  it('navegação: rede primeiro; sem rede, o index.html em cache', async () => {
    const { handlers, caches, fetchSpy } = boot();
    fetchSpy.mockRejectedValueOnce(new Error('offline'));
    caches.match.mockResolvedValueOnce('INDEX');
    const nav = fetchEvent('https://app.teste/biblioteca', { mode: 'navigate' });
    handlers.get('fetch')?.(nav.event);
    expect(nav.respondWith).toHaveBeenCalledTimes(1);
    await expect(nav.respondWith.mock.calls[0]?.[0] as Promise<unknown>).resolves.toBe('INDEX');
    expect(caches.match).toHaveBeenCalledWith('/index.html');
  });

  it('assets: cache primeiro', async () => {
    const { handlers, caches } = boot();
    caches.match.mockResolvedValueOnce('HIT');
    const asset = fetchEvent('https://app.teste/assets/app-abc123.js');
    handlers.get('fetch')?.(asset.event);
    await expect(asset.respondWith.mock.calls[0]?.[0] as Promise<unknown>).resolves.toBe('HIT');
  });

  it('assets: o cache ignora `Vary` (módulos pedem com Origin; o pré-cache baixou sem)', () => {
    const { handlers, caches } = boot();
    const asset = fetchEvent('https://app.teste/assets/nunca-aberto-online.js');
    handlers.get('fetch')?.(asset.event);
    expect(caches.match).toHaveBeenCalledWith(expect.anything(), { ignoreVary: true });
  });

  it('ativação apaga só os caches antigos do app shell', async () => {
    const { handlers, caches } = boot();
    const waitUntil = vi.fn();
    handlers.get('activate')?.({ waitUntil });
    await (waitUntil.mock.calls[0]?.[0] as Promise<unknown>);
    expect(caches.delete).toHaveBeenCalledWith('bdg-shell-velho');
    expect(caches.delete).not.toHaveBeenCalledWith('outro-cache');
  });
});
