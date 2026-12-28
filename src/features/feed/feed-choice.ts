import { useState } from 'react';

import type { ActivityType, FeedPreferences } from '../../domain/feed/types';

export const FEED_EXPLANATION =
  'Marque o que pode aparecer para os seus amigos na Comunidade. O que está como “Só eu” nunca aparece. Desmarcar esconde também o que já apareceu.';

/** Estado local da escolha, inicializado das preferências (ou dos padrões do sistema). */
export function useFeedChoice(initial: FeedPreferences | undefined) {
  const [edited, setEdited] = useState<Record<ActivityType, boolean> | null>(null);
  return [edited ?? initial?.types, setEdited] as const;
}
