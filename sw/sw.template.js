/* Service worker do app shell (ADR-059). Gerado no build: a versão e a lista de pré-cache são preenchidas pelo plugin do Vite.
 *
 * Só guarda os arquivos do próprio app (HTML, JS, CSS, fontes e ícones) para ele abrir sem internet.
 * NUNCA toca em API: só trata GET da mesma origem; Supabase, Edge Functions e Storage são de outra
 * origem (e os caminhos de API são recusados mesmo se um dia forem proxied na mesma origem).
 */
const VERSION = '__VERSION__';
const CACHE = 'bdg-shell-' + VERSION;
const PRECACHE = __PRECACHE__;
const NEVER = ['/auth/', '/rest/', '/functions/', '/storage/', '/realtime/', '/api/'];

self.addEventListener('install', (event) => {
  // Sem skipWaiting: a versão nova espera o usuário escolher "recarregar" (nunca no meio de uma edição).
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('bdg-shell-') && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (NEVER.some((prefix) => url.pathname.startsWith(prefix))) return;

  if (request.mode === 'navigate') {
    // HTML: rede primeiro; sem rede, o index.html do app (SPA).
    event.respondWith(fetch(request).catch(() => caches.match('/index.html')));
    return;
  }

  if (url.pathname.startsWith('/assets/') || PRECACHE.includes(url.pathname)) {
    event.respondWith(
      // `ignoreVary`: o pré-cache baixou o arquivo sem `Origin`; o <script type=module> pede com `Origin`
      // e um `Vary: Origin` do servidor faria o cache "errar" justo nos chunks nunca abertos online.
      caches.match(request, { ignoreVary: true }).then(
        (hit) =>
          hit ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
  }
});
