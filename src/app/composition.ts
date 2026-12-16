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
  const engine = createOfflineEngine({
    connectivity: browserConnectivity(),
    executors: registry.executors,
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

  const appUpdate = createAppUpdate();
  appUpdate.register();

  return {
    sync: engine,
    appUpdate,
    auth: createSupabaseAuthAdapter(client),
    account: createSupabaseAccountAdapter(client),
    data: createSupabaseDataAdapter(client, parsed.data.VITE_SUPABASE_URL),
    library: createSupabaseLibraryAdapter(client),
    game: createSupabaseGameAdapter(client),
    journey: createSupabaseJourneyAdapter(client),
    stats: createSupabaseStatsAdapter(client),
    catalog: createSupabaseCatalogAdapter(client),
    collections: createSupabaseCollectionsAdapter(client),
    wishlist: createSupabaseWishlistAdapter(client),
    progress: createSupabaseProgressAdapter(client),
    timer: createSupabaseTimerAdapter(client),
    purchases: createSupabasePurchasesAdapter(client),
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
      cropAvatar: (file) => cropSquare(file, AVATAR_SIZE_PX),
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
