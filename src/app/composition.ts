/**
 * Raiz de composição (ADR-036): único arquivo da UI que importa
 * `infrastructure`. Instancia os adaptadores e os entrega como dependências.
 */
import { z } from 'zod';

import { AVATAR_SIZE_PX } from '../domain/account/types';
import {
  CAPTURE_MAX_EDGE,
  CAPTURE_MAX_BYTES,
  THUMB_EDGE,
  THUMB_MAX_BYTES,
} from '../domain/journey/captures';
import type { AppDependencies } from '../features/core/dependencies-context';
import { createSupabaseAccountAdapter } from '../infrastructure/supabase/account-adapter';
import { createSupabaseAuthAdapter } from '../infrastructure/supabase/auth-adapter';
import { createSupabaseCatalogAdapter } from '../infrastructure/supabase/catalog-adapter';
import {
  createSupabaseAnonymousClient,
  createSupabaseBrowserClient,
} from '../infrastructure/supabase/client';
import { createSupabaseDataAdapter } from '../infrastructure/supabase/data-adapter';
import { createSupabaseFeedAdapter } from '../infrastructure/supabase/feed-adapter';
import { createSupabaseGameAdapter } from '../infrastructure/supabase/game-adapter';
import { createSupabaseJourneyAdapter } from '../infrastructure/supabase/journey-adapter';
import { createSupabaseLibraryAdapter } from '../infrastructure/supabase/library-adapter';
import { createSupabasePublicProfileAdapter } from '../infrastructure/supabase/public-profile-adapter';
import { createSupabaseCollectionsAdapter } from '../infrastructure/supabase/collections-adapter';
import { createSupabaseProgressAdapter } from '../infrastructure/supabase/progress-adapter';
import { createSupabaseIntegrationsAdapter } from '../infrastructure/supabase/integrations-adapter';
import { createSupabasePricesAdapter } from '../infrastructure/supabase/prices-adapter';
import { createSupabaseLabAdapter } from '../infrastructure/supabase/lab-adapter';
import { createSupabaseCompanionsAdapter } from '../infrastructure/supabase/companions-adapter';
import { createSupabaseReviewAdapter } from '../infrastructure/supabase/review-adapter';
import { createSupabasePurchasesAdapter } from '../infrastructure/supabase/purchases-adapter';
import { createSupabaseSocialAdapter } from '../infrastructure/supabase/social-adapter';
import { createSupabaseStatsAdapter } from '../infrastructure/supabase/stats-adapter';
import { createSupabaseTimerAdapter } from '../infrastructure/supabase/timer-adapter';
import { createSupabaseWishlistAdapter } from '../infrastructure/supabase/wishlist-adapter';
import { createOfflineEngine } from '../infrastructure/offline/engine';
import { createRegistry } from '../infrastructure/offline/decorate';
import { describeSyncError, isDuplicateFailure } from '../infrastructure/offline/messages';
import { browserConnectivity } from '../infrastructure/offline/network';
import { createAppUpdate } from '../infrastructure/offline/service-worker';
import { LISTS_DUPLICATE_OK, createListsOffline } from '../infrastructure/offline/lists-rules';
import {
  JOURNEY_DUPLICATE_OK,
  createJourneyOffline,
} from '../infrastructure/offline/journey-rules';
import type { Rebaser } from '../infrastructure/offline/engine';
import { cacheAccount, cacheProgress, cacheStats } from '../infrastructure/offline/cached-reads';
import { createSupabasePull } from '../infrastructure/offline/supabase-sync';
import { cropSquare, prepareImage } from '../shared/image';

const envSchema = z.object({
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .min(1)
    // Nunca a chave secreta/service role no cliente (ADR-030).
    .refine((key) => !key.startsWith('sb_secret_'), 'Chave secreta não pode ir para o frontend.')
    .refine(
      (key) => !looksLikeServiceRoleJwt(key),
      'Chave service_role não pode ir para o frontend.',
    ),
  VITE_AUTH_GOOGLE_ENABLED: z.enum(['true', 'false']).default('false'),
});

function looksLikeServiceRoleJwt(key: string): boolean {
  const payload = key.split('.')[1];
  if (!payload) {
    return false;
  }
  try {
    const decoded = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as {
      role?: unknown;
    };
    return decoded.role === 'service_role';
  } catch {
    return false;
  }
}

export function createDependencies(
  env: Record<string, unknown> = import.meta.env,
): AppDependencies {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Configuração do frontend inválida (${fields}). Veja .env.example.`);
  }

  const client = createSupabaseBrowserClient({
    url: parsed.data.VITE_SUPABASE_URL,
    publishableKey: parsed.data.VITE_SUPABASE_PUBLISHABLE_KEY,
  });

  // Motor offline (ADR-058): fila, espelho e leituras em cache, num IndexedDB por usuário.
  const registry = createRegistry();
  const rebasers: Record<string, Rebaser> = {};
  const engine = createOfflineEngine({
    connectivity: browserConnectivity(),
    executors: registry.executors,
    rebasers,
    duplicateIsOk: new Set([...JOURNEY_DUPLICATE_OK, ...LISTS_DUPLICATE_OK]),
    pull: createSupabasePull(client),
    describeError: describeSyncError,
    isDuplicate: isDuplicateFailure,
  });
  // Adiado: o Auth não pode ser chamado de dentro do próprio callback de mudança de sessão.
  const follow = (userId: string | null) => {
    setTimeout(() => {
      void engine.setUser(userId);
    }, 0);
  };
  void client.auth.getSession().then(({ data }) => {
    follow(data.session?.user.id ?? null);
  });
  client.auth.onAuthStateChange((_event, session) => {
    follow(session?.user.id ?? null);
  });

  const onlineLibrary = createSupabaseLibraryAdapter(client);
  const onlineGame = createSupabaseGameAdapter(client);
  const onlineJourney = createSupabaseJourneyAdapter(client);
  const onlineData = createSupabaseDataAdapter(client, parsed.data.VITE_SUPABASE_URL);
  const offline = createJourneyOffline(
    { library: onlineLibrary, game: onlineGame, journey: onlineJourney, data: onlineData },
    client,
    engine,
    registry,
    rebasers,
  );
  const lists = createListsOffline(
    {
      collections: createSupabaseCollectionsAdapter(client),
      wishlist: createSupabaseWishlistAdapter(client),
      purchases: createSupabasePurchasesAdapter(client),
    },
    engine,
    registry,
  );
  // Depois de cada sincronização completa, baixa o que o aparelho precisa para o modo offline.
  let prefetchedAt: string | null = null;
  engine.subscribe(() => {
    const { lastSyncAt } = engine.getSnapshot();
    if (lastSyncAt && lastSyncAt !== prefetchedAt) {
      prefetchedAt = lastSyncAt;
      void offline.prefetch();
      void lists.prefetch();
    }
  });

  const appUpdate = createAppUpdate();
  appUpdate.register();

  return {
    sync: engine,
    appUpdate,
    auth: createSupabaseAuthAdapter(client),
    account: cacheAccount(createSupabaseAccountAdapter(client), engine, registry),
    data: offline.data,
    library: offline.library,
    game: offline.game,
    journey: offline.journey,
    stats: cacheStats(createSupabaseStatsAdapter(client), engine, registry),
    catalog: createSupabaseCatalogAdapter(client),
    collections: lists.collections,
    wishlist: lists.wishlist,
    progress: cacheProgress(createSupabaseProgressAdapter(client), engine, registry),
    timer: createSupabaseTimerAdapter(client),
    purchases: lists.purchases,
    companions: createSupabaseCompanionsAdapter(client),
    lab: createSupabaseLabAdapter(client),
    review: createSupabaseReviewAdapter(client),
    prices: createSupabasePricesAdapter(client),
    integrations: createSupabaseIntegrationsAdapter(client),
    social: createSupabaseSocialAdapter(client),
    feed: createSupabaseFeedAdapter(client),
    publicProfile: createSupabasePublicProfileAdapter(
      client,
      createSupabaseAnonymousClient({
        url: parsed.data.VITE_SUPABASE_URL,
        publishableKey: parsed.data.VITE_SUPABASE_PUBLISHABLE_KEY,
      }),
    ),
    media: {
      cropAvatar: (file, area) => cropSquare(file, AVATAR_SIZE_PX, area),
      prepareCapture: (file) =>
        prepareImage(file, {
          maxEdge: CAPTURE_MAX_EDGE,
          maxBytes: CAPTURE_MAX_BYTES,
          thumbEdge: THUMB_EDGE,
          thumbMaxBytes: THUMB_MAX_BYTES,
        }),
    },
    features: { googleAuth: parsed.data.VITE_AUTH_GOOGLE_ENABLED === 'true' },
  };
}
