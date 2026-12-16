/** Conectividade do aparelho e classificação de falhas de rede (ADR-058). */

export interface Connectivity {
  isOnline(): boolean;
  subscribe(listener: (online: boolean) => void): () => void;
  /** Uma chamada falhou por rede mesmo com o navegador dizendo "online". */
  markUnreachable(): void;
  /** Uma chamada ao servidor funcionou. */
  markReachable(): void;
}

const NETWORK_MESSAGE =
  /failed to fetch|networkerror|network request failed|load failed|fetch failed/i;

/** Falha de rede (ou servidor fora do ar): vale tentar de novo depois; não é rejeição. */
export function isNetworkFailure(error: unknown): boolean {
  if (error instanceof TypeError) {
    return true;
  }
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const { code, message, status } = error as {
    code?: unknown;
    message?: unknown;
    status?: unknown;
  };
  if (code === 'network') {
    return true;
  }
  if (
    typeof status === 'number' &&
    (status === 0 || status === 502 || status === 503 || status === 504)
  ) {
    return true;
  }
  return typeof message === 'string' && NETWORK_MESSAGE.test(message);
}

export function browserConnectivity(
  target: Pick<Window, 'addEventListener' | 'removeEventListener'> = window,
  nav: Pick<Navigator, 'onLine'> = navigator,
): Connectivity {
  const listeners = new Set<(online: boolean) => void>();
  let unreachable = false;
  const current = () => nav.onLine && !unreachable;
  const emit = () => {
    for (const listener of listeners) {
      listener(current());
    }
  };
  const onOnline = () => {
    unreachable = false;
    emit();
  };
  target.addEventListener('online', onOnline);
  target.addEventListener('offline', emit);
  return {
    isOnline: current,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    markUnreachable() {
      if (!unreachable) {
        unreachable = true;
        emit();
      }
    },
    markReachable() {
      if (unreachable) {
        unreachable = false;
        emit();
      }
    },
  };
}

/** Conectividade controlável (testes e fakes). */
export function manualConnectivity(initial = true): Connectivity & { set(online: boolean): void } {
  let online = initial;
  const listeners = new Set<(online: boolean) => void>();
  const set = (value: boolean) => {
    online = value;
    for (const listener of listeners) {
      listener(online);
    }
  };
  return {
    isOnline: () => online,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    markUnreachable: () => {
      set(false);
    },
    markReachable: () => {
      if (!online) set(true);
    },
    set,
  };
}
