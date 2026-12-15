import { useState } from 'react';

import type { ActivityType, FeedPreferences } from '../../domain/feed/types';

export const FEED_EXPLANATION =
  'Gerar uma atividade não é publicar: seus amigos só veem o que a privacidade do item já deixa. Um jogo ou conclusão “Só eu” nunca aparece. Desligar um tipo esconde as atividades dele, inclusive as que já existem.';

/** Estado local da escolha, inicializado das preferências (ou dos padrões do sistema). */
export function useFeedChoice(initial: FeedPreferences | undefined) {
  const [edited, setEdited] = useState<Record<ActivityType, boolean> | null>(null);
  return [edited ?? initial?.types, setEdited] as const;
}
