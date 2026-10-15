import { SourceUnavailable } from '../catalog/types.ts';

export interface RateLimiterOptions {
  /** Requisições iniciadas por segundo (IGDB: 4). */
  perSecond: number;
  /** Requisições abertas ao mesmo tempo (IGDB: 8). */
  maxConcurrent: number;
  /** Espera máxima na fila antes de desistir (a busca não pode travar). */
  maxWaitMs: number;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
}

/**
 * Limite de taxa e de concorrência do lado do servidor, por instância da
 * função (ADR-041). Instâncias diferentes não se coordenam: o 429 do IGDB,
 * tratado no cliente, cobre o excedente.
 */
export class RateLimiter {
  private starts: number[] = [];
  private active = 0;

  private readonly options: RateLimiterOptions;

  constructor(options: RateLimiterOptions) {
    this.options = options;
  }

  async run<T>(task: () => Promise<T>): Promise<T> {
    const { perSecond, maxConcurrent, maxWaitMs, now, sleep } = this.options;
    const deadline = now() + maxWaitMs;
    for (;;) {
      const current = now();
      this.starts = this.starts.filter((start) => current - start < 1000);
      if (this.starts.length < perSecond && this.active < maxConcurrent) {
        break;
      }
      if (current >= deadline) {
        throw new SourceUnavailable('unstable', 'local_rate_limit');
      }
      const oldest = this.starts[0];
      const untilSlot =
        this.starts.length >= perSecond && oldest !== undefined ? 1000 - (current - oldest) : 25;
      await sleep(Math.max(5, Math.min(untilSlot, deadline - current)));
    }
    this.starts.push(now());
    this.active += 1;
    try {
      return await task();
    } finally {
      this.active -= 1;
    }
  }
}
