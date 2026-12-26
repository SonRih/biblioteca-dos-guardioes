import type { CropArea } from '../../domain/account/avatar-crop';
import { createContext, useContext } from 'react';

import type { CaptureUpload } from '../../domain/journey/types';
import type { AppUpdatePort } from '../../domain/ports/app-update-port';
import type { AccountPort } from '../../domain/ports/account-port';
import type { AuthPort } from '../../domain/ports/auth-port';
import type { CatalogPort } from '../../domain/ports/catalog-port';
import type { CollectionsPort } from '../../domain/ports/collections-port';
import type { DataPort } from '../../domain/ports/data-port';
import type { GamePort } from '../../domain/ports/game-port';
import type { IntegrationsPort } from '../../domain/ports/integrations-port';
import type { JourneyPort } from '../../domain/ports/journey-port';
import type { LabPort } from '../../domain/ports/lab-port';
import type { LibraryPort } from '../../domain/ports/library-port';
import type { ProgressPort } from '../../domain/ports/progress-port';
import type { PublicProfilePort } from '../../domain/ports/public-profile-port';
import type { PricesPort } from '../../domain/ports/prices-port';
import type { CompanionsPort } from '../../domain/ports/companions-port';
import type { ReviewPort } from '../../domain/ports/review-port';
import type { PurchasesPort } from '../../domain/ports/purchases-port';
import type { FeedPort } from '../../domain/ports/feed-port';
import type { SocialPort } from '../../domain/ports/social-port';
import type { SyncPort } from '../../domain/ports/sync-port';
import type { StatsPort } from '../../domain/ports/stats-port';
import type { TimerPort } from '../../domain/ports/timer-port';
import type { WishlistPort } from '../../domain/ports/wishlist-port';

/**
 * Dependências montadas pela raiz de composição (`src/app/composition.ts`,
 * ADR-036) e entregues à UI por provider. Testes injetam fakes aqui.
 */
export interface AppDependencies {
  auth: AuthPort;
  account: AccountPort;
  data: DataPort;
  publicProfile: PublicProfilePort;
  library: LibraryPort;
  game: GamePort;
  /** Sessões, conclusões e momentos de um jogo (Fase 5). */
  journey: JourneyPort;
  /** Estatísticas derivadas (Fase 6, doc 18). */
  stats: StatsPort;
  /** Catálogo a partir do IGDB (Edge Functions, ADR-041). */
  catalog: CatalogPort;
  /** Listas pessoais (Fase 7A, ADR-047). */
  collections: CollectionsPort;
  /** Wishlist com preços manuais (Fase 7B, ADR-034, ADR-048). */
  wishlist: WishlistPort;
  /** XP e níveis, só leitura (Fase 8A, ADR-028, ADR-050). */
  progress: ProgressPort;
  /** Cronômetro de sessão no servidor (Fase 8.5A, ADR-052). */
  timer: TimerPort;
  /** Compras por cópia e custo por hora, privadas (Fase 8.5C, ADR-053). */
  purchases: PurchasesPort;
  /** Companheiros de jornada, o Salão dos Heróis (Fase 14.2A, ADR-071). */
  companions: CompanionsPort;
  /** Laboratório da conta de testes (ADR-098). */
  lab: LabPort;
  review: ReviewPort;
  /** Preços de catálogo e valor da biblioteca (Fase 14, ADR-069). */
  prices: PricesPort;
  /** Importação e contas de integração (Fase 12, ADR-061). */
  integrations: IntegrationsPort;
  /** Amizades e bloqueios (Fase 9A, ADR-056). */
  social: SocialPort;
  /** Feed, reações e comentários (Fase 9C, ADR-057). */
  feed: FeedPort;
  /** Fila offline e sincronização da jornada (Fase 10, ADR-058). */
  sync: SyncPort;
  /** Aviso de nova versão do app (service worker, ADR-059). */
  appUpdate: AppUpdatePort;
  media: {
    /**
     * Recorte quadrado do avatar (canvas no navegador): a região escolhida na janela de
     * recorte ou, sem ela, o centro. Só a imagem final sobe (Fase 13A).
     */
    cropAvatar(file: Blob, area?: CropArea): Promise<Blob>;
    /** Compressão quando ajuda e miniatura WebP da captura (canvas, ADR-042). */
    prepareCapture(file: Blob): Promise<CaptureUpload>;
  };
  features: {
    /** Login com Google só aparece quando o provedor está configurado no ambiente. */
    googleAuth: boolean;
  };
}

export const DependenciesContext = createContext<AppDependencies | null>(null);

export function useDependencies(): AppDependencies {
  const dependencies = useContext(DependenciesContext);
  if (!dependencies) {
    throw new Error('useDependencies precisa estar dentro de <DependenciesProvider>.');
  }
  return dependencies;
}
