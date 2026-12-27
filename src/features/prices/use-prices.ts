import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { RefreshScope } from '../../domain/prices/types';
import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';

const pricesRoot = (userId: string) => ['prices', userId] as const;

/** Painel "Valor da biblioteca" (stats_library_value), por loja/plataforma. */
export function useLibraryValue(platformId: string | null) {
  const { prices } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: [...pricesRoot(userId), 'value', platformId],
    queryFn: () => prices.libraryValue(platformId),
  });
}

/** "Quanto paguei?": jogos sem preço pago. */
export function useMissingPrices(platformId: string | null, limit: number) {
  const { prices } = useDependencies();
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: [...pricesRoot(userId), 'missing', platformId, limit],
    queryFn: () => prices.missingPrices(platformId, limit, 0),
  });
}

/** Preços e dados de loja de jogos do catálogo (wishlist e página do jogo). */
export function useCatalogPrices(gameIds: string[]) {
  const { prices } = useDependencies();
  const userId = useCurrentUserId();
  const key = [...new Set(gameIds)].sort();
  return useQuery({
    queryKey: [...pricesRoot(userId), 'catalog', key],
    queryFn: () => prices.catalogPrices(key),
    enabled: key.length > 0,
  });
}

export interface RefreshState {
  running: boolean;
  /** Jogos que ainda faltam depois da última rodada. */
  remaining: number;
  /** A fonte pediu para esperar: o que deu já foi gravado. */
  limited: boolean;
  /** Sem chave do IsThereAnyDeal e sem Steam neste ambiente. */
  notConfigured: boolean;
  failed: boolean;
}

const MAX_ROUNDS = 25;

/**
 * Atualiza os preços da fila do usuário em rodadas (retomada): chama a função até acabar, até a fonte
 * pedir calma ou até não haver progresso. O servidor garante no máximo 1x por dia por jogo, então abrir
 * a tela de novo não repete consulta (ADR-069). `auto` dispara uma vez ao abrir.
 */
export function usePriceRefresh(scope: RefreshScope, auto: boolean) {
  const { prices } = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const [state, setState] = useState<RefreshState>({
    running: false,
    remaining: 0,
    limited: false,
    notConfigured: false,
    failed: false,
  });
  const running = useRef(false);
  const progressed = useRef(false);

  const run = useCallback(
    async (force: boolean) => {
      if (running.current) {
        return;
      }
      running.current = true;
      progressed.current = false;
      setState({
        running: true,
        remaining: 0,
        limited: false,
        notConfigured: false,
        failed: false,
      });
      try {
        for (let round = 0; round < MAX_ROUNDS; round += 1) {
          const outcome = await prices.refresh(scope, force);
          if (outcome.status === 'error') {
            setState((current) => ({
              ...current,
              running: false,
              notConfigured: outcome.code === 'not_configured',
              limited: outcome.code === 'rate_limited',
              failed: outcome.code === 'source_unavailable',
            }));
            return;
          }
          if (outcome.updated > 0) {
            progressed.current = true;
            // As franquias aparecem conforme chegam.
            if (scope === 'franchises') {
              await queryClient.invalidateQueries({ queryKey: ['franchises', userId] });
            }
          }
          setState((current) => ({
            ...current,
            remaining: outcome.remaining,
            limited: outcome.limited,
          }));
          if (outcome.remaining === 0 || outcome.limited || outcome.updated === 0) {
            break;
          }
        }
        setState((current) => ({ ...current, running: false }));
      } catch {
        setState((current) => ({ ...current, running: false, failed: true }));
      } finally {
        running.current = false;
        if (progressed.current && scope !== 'franchises') {
          await queryClient.invalidateQueries({ queryKey: pricesRoot(userId) });
        }
      }
    },
    [prices, scope, queryClient, userId],
  );

  useEffect(() => {
    if (auto) {
      // Adia para fora do corpo do efeito: a atualização muda o estado de tela.
      void Promise.resolve().then(() => run(false));
    }
  }, [auto, run]);

  return { state, refresh: (force = true) => run(force) };
}

/**
 * Uma vez por dia por aparelho (23/12): a Biblioteca busca sozinha preço e dados de loja
 * (publisher, desenvolvedora) dos jogos que ainda não têm; antes isso só rodava no painel Valor.
 * O servidor já limita a 1x por dia por jogo. Sem armazenamento disponível, não roda sozinho.
 */
export function dueToday(key: string, today: string): boolean {
  try {
    if (window.localStorage.getItem(key) === today) return false;
    window.localStorage.setItem(key, today);
    return true;
  } catch {
    return false;
  }
}
