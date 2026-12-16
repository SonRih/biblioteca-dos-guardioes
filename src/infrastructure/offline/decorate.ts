import { LibraryFailure } from '../../domain/library/types';
import { OFFLINE_ID_PREFIX } from '../../domain/sync/types';
import type { OutboxRow } from './db';
import type { Executor, OfflineEngine } from './engine';
import { isNetworkFailure } from './network';

/**
 * Decoração das portas com a fila offline (ADR-058). Online, a escrita vai direto
 * pela porta (erros de validação aparecem na hora). Vai para a fila quando está
 * offline, a chamada falha por rede ou já há mutações pendentes na mesma entidade
 * (a ordem de gravação é preservada). A leitura devolve o último resultado em cache,
 * com as mutações pendentes sobrepostas.
 */

/** Efeito otimista de uma mutação pendente sobre o resultado de uma leitura. */
export interface Overlay {
  /** `porta.método` da leitura. */
  read: string;
  apply(data: never, writeArgs: never, readArgs: never, meta: never): unknown;
}

export interface WriteRule {
  /** Nome estável da operação na fila (`library.setStatus`). */
  op: string;
  keys(args: never): string[];
  label(args: never): string;
  userGameId?(args: never): string | null;
  /** Captura a base de conflito (do espelho) na hora de enfileirar. */
  meta?(args: never, engine: OfflineEngine): Promise<Record<string, unknown>>;
  /** Valor devolvido quando a escrita foi enfileirada (id do jogo, "lote" de desfazer…). */
  queued?(args: never, seq: number): unknown;
  /** Como reenviar. Padrão: chamar o mesmo método da porta online com os mesmos argumentos. */
  executor?: Executor;
  overlays?: Overlay[];
}

export interface PortSpec<P> {
  name: string;
  /** Leituras com cache (último resultado + sobreposição das pendências). */
  reads: (keyof P & string)[];
  writes: Partial<Record<keyof P & string, WriteRule>>;
  /**
   * A leitura pode ir para o IndexedDB? Dados de terceiros (perfis e estatísticas de outra
   * pessoa) nunca são guardados no aparelho (ADR-058). Padrão: sim.
   */
  cacheable?: (method: string, args: unknown[]) => boolean;
}

export interface OfflineRegistry {
  executors: Record<string, Executor>;
  overlays: Map<string, { op: string; apply: Overlay['apply'] }[]>;
}

export function createRegistry(): OfflineRegistry {
  return { executors: {}, overlays: new Map() };
}

const readKey = (port: string, method: string, args: unknown[]) =>
  `${port}.${method}:${JSON.stringify(args)}`;

async function withOverlays(
  registry: OfflineRegistry,
  engine: OfflineEngine,
  readId: string,
  readArgs: unknown[],
  data: unknown,
): Promise<unknown> {
  const overlays = registry.overlays.get(readId);
  if (!overlays || overlays.length === 0) return data;
  let result = data;
  for (const entry of await engine.active()) {
    for (const overlay of overlays) {
      if (overlay.op === entry.op) {
        result = overlay.apply(
          result as never,
          entry.args as never,
          readArgs as never,
          entry.meta as never,
        );
      }
    }
  }
  return result;
}

export function decoratePort<P extends object>(
  online: P,
  spec: PortSpec<P>,
  engine: OfflineEngine,
  registry: OfflineRegistry,
): P {
  for (const [method, rule] of Object.entries(spec.writes) as [string, WriteRule][]) {
    registry.executors[rule.op] =
      rule.executor ??
      ((entry: OutboxRow) => {
        const fn = (online as Record<string, (...args: unknown[]) => Promise<unknown>>)[method];
        return (fn as (...args: unknown[]) => Promise<unknown>)
          .apply(online, entry.args)
          .then(() => undefined);
      });
    for (const overlay of rule.overlays ?? []) {
      const list = registry.overlays.get(overlay.read) ?? [];
      list.push({
        op: rule.op,
        apply: (data, writeArgs, readArgs, meta) => overlay.apply(data, writeArgs, readArgs, meta),
      });
      registry.overlays.set(overlay.read, list);
    }
  }

  return new Proxy(online, {
    get(target, property, receiver) {
      const method = String(property);
      const original = Reflect.get(target, property, receiver) as unknown;
      if (typeof original !== 'function') return original;
      const call = (original as (...args: unknown[]) => Promise<unknown>).bind(target);

      if ((spec.reads as string[]).includes(method)) {
        return async (...args: unknown[]) => {
          if (spec.cacheable && !spec.cacheable(method, args)) return call(...args);
          const key = readKey(spec.name, method, args);
          const readId = `${spec.name}.${method}`;
          if (engine.isOnline()) {
            try {
              const data = await call(...args);
              await engine.saveRead(key, data);
              // Quando a tela mostra "dados de 15/12, 21h", vem daqui (último resultado da porta).
              await engine.saveRead(`stamp:${spec.name}`, Date.now());
              return await withOverlays(registry, engine, readId, args, data);
            } catch (error) {
              if (!isNetworkFailure(error)) throw error;
              const cached = await engine.loadRead(key);
              if (!cached) throw error;
              return withOverlays(registry, engine, readId, args, cached.data);
            }
          }
          const cached = await engine.loadRead(key);
          if (!cached) throw new LibraryFailure('network');
          return withOverlays(registry, engine, readId, args, cached.data);
        };
      }

      const rule = spec.writes[method as keyof P & string];
      if (rule) {
        return async (...args: unknown[]) => {
          const keys = rule.keys(args as never);
          if (!(await engine.mustQueue(keys))) {
            try {
              const result = await call(...args);
              engine.serverWritten();
              return result;
            } catch (error) {
              if (!isNetworkFailure(error)) throw error;
            }
          }
          let seq: number;
          try {
            const meta = rule.meta ? await rule.meta(args as never, engine) : {};
            seq = await engine.enqueue({
              op: rule.op,
              args,
              meta,
              keys,
              label: rule.label(args as never),
              userGameId: rule.userGameId?.(args as never) ?? null,
            });
          } catch {
            // Sem armazenamento local (sem espaço ou bloqueado pelo navegador): não dá para guardar aqui.
            throw new LibraryFailure('storage_unavailable');
          }
          return rule.queued ? rule.queued(args as never, seq) : undefined;
        };
      }
      return call;
    },
  });
}

/** Lote "de mentira" devolvido por uma exclusão enfileirada (desfazer descarta a entrada). */
export function offlineBatchId(seq: number): string {
  return `${OFFLINE_ID_PREFIX}${String(seq)}`;
}

export function parseOfflineBatchId(batchId: string): number | null {
  if (!batchId.startsWith(OFFLINE_ID_PREFIX)) return null;
  const seq = Number(batchId.slice(OFFLINE_ID_PREFIX.length));
  return Number.isInteger(seq) ? seq : null;
}
