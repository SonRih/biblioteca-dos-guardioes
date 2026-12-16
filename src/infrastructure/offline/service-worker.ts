import type { AppUpdatePort } from '../../domain/ports/app-update-port';

/**
 * Registro do service worker do app shell (ADR-059) e aviso de nova versão.
 * Só em produção; a versão nova espera o clique em "recarregar".
 */
export function createAppUpdate(): AppUpdatePort & { register(): void } {
  let ready = false;
  let waiting: ServiceWorker | null = null;
  const listeners = new Set<() => void>();
  const setReady = (worker: ServiceWorker) => {
    waiting = worker;
    ready = true;
    for (const listener of listeners) listener();
  };

  return {
    getSnapshot: () => ready,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    apply() {
      if (!waiting) return;
      navigator.serviceWorker.addEventListener(
        'controllerchange',
        () => {
          window.location.reload();
        },
        { once: true },
      );
      waiting.postMessage({ type: 'SKIP_WAITING' });
    },
    register() {
      if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
      void navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((registration) => {
          // Atualização que já estava esperando quando a página abriu.
          if (registration.waiting && navigator.serviceWorker.controller) {
            setReady(registration.waiting);
          }
          registration.addEventListener('updatefound', () => {
            const installing = registration.installing;
            installing?.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                setReady(installing);
              }
            });
          });
          // Procura versão nova de hora em hora, com o app aberto.
          setInterval(
            () => {
              void registration.update();
            },
            60 * 60 * 1000,
          );
        })
        .catch(() => undefined);
    },
  };
}
