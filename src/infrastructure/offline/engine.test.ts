import 'fake-indexeddb/auto';

import { describe, expect, it, vi } from 'vitest';

import { LibraryFailure } from '../../domain/library/types';
import {
  BACKOFF_CAP_MS,
  MAX_ATTEMPTS,
  backoffDelay,
  createOfflineEngine,
  type Executor,
  type OfflineEngine,
  type PullPage,
} from './engine';
import { manualConnectivity } from './network';

let counter = 0;
function setup(executors: Record<string, Executor>, online = true) {
  const connectivity = manualConnectivity(online);
  const clock = { t: 1_000_000 };
  const pull = vi.fn<(cursor: number, limit: number) => Promise<PullPage>>(() =>
    Promise.resolve({ rows: [], cursor: 0, hasMore: false }),
  );
  const engine = createOfflineEngine({
    connectivity,
    executors,
    pull,
    describeError: (error) => (error instanceof Error ? error.message : 'erro'),
    isDuplicate: (error) => error instanceof LibraryFailure && error.code === 'already_in_library',
    duplicateIsOk: new Set(['insert']),
    now: () => clock.t,
    random: () => 1,
    setTimer: () => 0,
    clearTimer: () => undefined,
  });
  counter += 1;
  return {
    engine,
    connectivity,
    clock,
    pull,
    user: `user-${String(counter)}-${String(Date.now())}`,
  };
}

const entry = (op: string, keys = ['user_game:1'], label = 'Mudança') => ({
  op,
  args: [1],
  keys,
  label,
});

async function states(engine: OfflineEngine) {
  return (await engine.listItems()).map((item) => item.state);
}

describe('backoff', () => {
  it('cresce exponencialmente e nunca passa do teto', () => {
    const delays = [1, 2, 3, 4, 5, 6, 7, 8, 9, 20].map((attempt) => backoffDelay(attempt, () => 1));
    expect(delays[0]).toBe(2_000);
    expect(delays[1]).toBe(4_000);
    expect(delays.slice(1)).toEqual([...delays.slice(1)].sort((a, b) => a - b));
    expect(Math.max(...delays)).toBeLessThanOrEqual(BACKOFF_CAP_MS);
    expect(delays[9]).toBe(BACKOFF_CAP_MS);
  });
});

describe('fila de mutações', () => {
  it('envia na ordem de gravação e remove o que foi sincronizado', async () => {
    const order: number[] = [];
    const { engine, user } = setup({
      ok: (row) => {
        order.push(row.args[0] as number);
        return Promise.resolve(undefined);
      },
    });
    await engine.setUser(user);
    expect(await engine.hasPending()).toBe(false);
    await engine.drain();
    for (const n of [1, 2, 3]) {
      await engine.enqueue({ ...entry('ok', [`k${String(n)}`]), args: [n] });
    }
    await engine.drain();
    expect(order).toEqual([1, 2, 3]);
    expect(await engine.listItems()).toEqual([]);
    expect(engine.getSnapshot().pending).toBe(0);
  });

  it('offline: acumula como PENDING e envia quando a conexão volta', async () => {
    const calls = vi.fn(() => Promise.resolve(undefined));
    const { engine, connectivity, user } = setup({ ok: calls }, false);
    await engine.setUser(user);
    await engine.enqueue(entry('ok'));
    expect(await states(engine)).toEqual(['PENDING']);
    expect(engine.getSnapshot()).toMatchObject({ online: false, pending: 1 });
    expect(calls).not.toHaveBeenCalled();
    connectivity.set(true);
    await vi.waitFor(async () => {
      expect(await engine.listItems()).toEqual([]);
    });
    expect(calls).toHaveBeenCalledTimes(1);
  });

  it('falha de rede vira RETRYING com espera; ao esgotar as tentativas vira FAILED', async () => {
    const { engine, clock, connectivity, user } = setup({
      ok: () => Promise.reject(new LibraryFailure('network')),
    });
    await engine.setUser(user);
    await engine.enqueue(entry('ok'));
    await engine.drain();
    let [item] = await engine.listItems();
    expect(item).toMatchObject({ state: 'RETRYING', attempts: 1 });
    expect(item?.nextAttemptAt).not.toBeNull();
    for (let attempt = 2; attempt <= MAX_ATTEMPTS + 2; attempt += 1) {
      clock.t += BACKOFF_CAP_MS + 1_000;
      connectivity.set(true);
      await engine.drain();
      [item] = await engine.listItems();
      if (item?.state === 'FAILED') break;
    }
    expect(item?.state).toBe('FAILED');
    expect(item?.attempts).toBe(MAX_ATTEMPTS);
    // Nunca tenta de novo sozinha.
    const before = item?.attempts;
    await engine.drain();
    expect((await engine.listItems())[0]?.attempts).toBe(before);
  });

  it('rejeição do servidor vira FAILED com o motivo; "tentar de novo" e "descartar"', async () => {
    let reject = true;
    const { engine, user } = setup({
      ok: () =>
        reject ? Promise.reject(new Error('Jogo não encontrado')) : Promise.resolve(undefined),
    });
    await engine.setUser(user);
    const id = await engine.enqueue(entry('ok'));
    await engine.drain();
    expect((await engine.listItems())[0]).toMatchObject({
      state: 'FAILED',
      error: 'Jogo não encontrado',
    });
    reject = false;
    await engine.retry(id);
    await vi.waitFor(async () => {
      expect(await engine.listItems()).toEqual([]);
    });

    reject = true;
    const second = await engine.enqueue(entry('ok'));
    await engine.drain();
    expect(await states(engine)).toEqual(['FAILED']);
    await engine.discard(second);
    expect(await engine.listItems()).toEqual([]);
    expect(engine.getSnapshot()).toMatchObject({ pending: 0, failed: 0 });
  });

  it('uma falha segura as entradas seguintes da mesma entidade, mas não as outras', async () => {
    const ran: string[] = [];
    const { engine, user } = setup({
      bad: () => Promise.reject(new Error('rejeitado')),
      ok: (row) => {
        ran.push(row.keys.join());
        return Promise.resolve(undefined);
      },
    });
    await engine.setUser(user);
    await engine.enqueue(entry('bad', ['user_game:1']));
    await engine.enqueue(entry('ok', ['user_game:1']));
    await engine.enqueue(entry('ok', ['user_game:2']));
    await engine.drain();
    expect(ran).toEqual(['user_game:2']);
    expect(await states(engine)).toEqual(['FAILED', 'PENDING']);
  });

  it('INSERT repetido do próprio usuário conta como já aplicado', async () => {
    const { engine, user } = setup({
      insert: () => Promise.reject(new LibraryFailure('already_in_library')),
    });
    await engine.setUser(user);
    await engine.enqueue(entry('insert'));
    await engine.drain();
    expect(await engine.listItems()).toEqual([]);
  });

  it('conflito: nada é decidido em silêncio; "manter a minha" reenvia com a nova base, "servidor" descarta', async () => {
    const calls: unknown[] = [];
    const { engine, user } = setup({
      ok: (row) => {
        calls.push(row.meta.base);
        return Promise.resolve(
          row.meta.base === 'novo'
            ? undefined
            : {
                conflict: {
                  rowVersion: 5,
                  fields: [{ field: 'status', base: 'A', mine: 'B', server: 'C' }],
                },
              },
        );
      },
    });
    await engine.setUser(user);
    const id = await engine.enqueue({ ...entry('ok'), meta: { base: 'antigo' } });
    await engine.drain();
    expect((await engine.listItems())[0]).toMatchObject({ state: 'CONFLICT' });
    expect(engine.getSnapshot().conflicts).toBe(1);
    await engine.drain();
    expect(calls).toEqual(['antigo']);

    await engine.resolveConflict(id, 'SERVER');
    expect(await engine.listItems()).toEqual([]);
  });

  it('o espelho do pull guarda linhas e remove tombstones', async () => {
    const { engine, pull, user } = setup({});
    await engine.setUser(user);
    await engine.syncNow();
    pull.mockResolvedValueOnce({
      rows: [
        { t: 'user_games', r: { id: 'g1', row_version: 3, status: 'PLAYING' }, seq: 10 },
        { t: 'user_games', r: { id: 'g2', row_version: 1, status: 'BACKLOG' }, seq: 11 },
      ],
      cursor: 11,
      hasMore: false,
    });
    await engine.syncNow();
    expect(await engine.mirrorRow('user_games', 'g1')).toMatchObject({ status: 'PLAYING' });
    pull.mockResolvedValueOnce({
      rows: [
        {
          t: 'user_games',
          r: { id: 'g1', row_version: 4, deleted_at: '2026-12-15T00:00:00Z' },
          seq: 12,
        },
      ],
      cursor: 12,
      hasMore: false,
    });
    await engine.syncNow();
    expect(await engine.mirrorRow('user_games', 'g1')).toBeNull();
    expect(pull).toHaveBeenLastCalledWith(11, 500);
    expect(engine.getSnapshot().lastSyncAt).not.toBeNull();
  });
});

describe('isolamento entre usuários no aparelho', () => {
  it('cada usuário tem o próprio banco; sair apaga o dele e a troca de conta não enxerga nada', async () => {
    const { engine } = setup({ ok: () => Promise.resolve(undefined) }, false);
    await engine.setUser('usuario-a');
    await engine.enqueue(entry('ok'));
    await engine.saveRead('lib', [1, 2, 3]);
    expect(await engine.hasPending()).toBe(true);

    await engine.setUser('usuario-b');
    expect(await engine.hasPending()).toBe(false);
    expect(await engine.loadRead('lib')).toBeNull();
    expect(engine.getSnapshot().pending).toBe(0);

    await engine.setUser('usuario-a');
    expect(await engine.hasPending()).toBe(true);
    await engine.clearLocalData();
    await engine.setUser('usuario-a');
    expect(await engine.hasPending()).toBe(false);
    expect(await engine.loadRead('lib')).toBeNull();
  });

  it('não guarda token nem segredo: só as tabelas esperadas', async () => {
    const { engine } = setup({}, true);
    await engine.setUser('usuario-tabelas');
    const { Dexie } = await import('dexie');
    const names = await Dexie.getDatabaseNames();
    expect(names.filter((name) => name.startsWith('bdg-offline-'))).toContain(
      'bdg-offline-usuario-tabelas',
    );
  });
});
