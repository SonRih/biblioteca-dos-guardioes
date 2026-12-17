import type { AccountPort } from '../../domain/ports/account-port';
import type { ProgressPort } from '../../domain/ports/progress-port';
import type { StatsPort } from '../../domain/ports/stats-port';
import { decoratePort, type OfflineRegistry } from './decorate';
import type { OfflineEngine } from './engine';

/**
 * Leituras só de leitura com o último resultado em cache (ADR-058, princípio 1): conta,
 * XP/medalhas e estatísticas. Nada é escrito offline aqui; quando a rede cai, a tela
 * mostra o último resultado. Estatísticas de OUTRA pessoa nunca vão para o aparelho.
 */
export function cacheAccount(
  port: AccountPort,
  engine: OfflineEngine,
  registry: OfflineRegistry,
): AccountPort {
  return decoratePort(
    port,
    { name: 'account', reads: ['getAccount'], writes: {} },
    engine,
    registry,
  );
}

export function cacheProgress(
  port: ProgressPort,
  engine: OfflineEngine,
  registry: OfflineRegistry,
): ProgressPort {
  return decoratePort(
    port,
    {
      name: 'progress',
      reads: ['getProgress', 'listAchievements', 'listRewards'],
      writes: {},
    },
    engine,
    registry,
  );
}

export function cacheStats(
  port: StatsPort,
  engine: OfflineEngine,
  registry: OfflineRegistry,
): StatsPort {
  const ownOnly = (method: string, args: unknown[]) => {
    // O `userId` opcional vem por último; com ele, a leitura é de OUTRA pessoa.
    if (method === 'overview' || method === 'yearRecap') return args[1] === undefined;
    if (
      method === 'playtime' ||
      method === 'completions' ||
      method === 'completionPlatforms' ||
      method === 'heatmap'
    ) {
      return args[2] === undefined;
    }
    return true;
  };
  return decoratePort(
    port,
    {
      name: 'stats',
      reads: [
        'overview',
        'playtime',
        'completions',
        'completionPlatforms',
        'distribution',
        'rankings',
        'gameTotals',
        'backlog',
        'heatmap',
        'milestones',
        'yearRecap',
      ],
      writes: {},
      cacheable: ownOnly,
    },
    engine,
    registry,
  );
}
