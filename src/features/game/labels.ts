import type { PlaytimeEntry } from '../../domain/game/types';

export const SOURCE_LABELS: Record<PlaytimeEntry['source'], string> = {
  SESSIONS: 'Sessões registradas',
  MANUAL: 'Total declarado por você',
  STEAM: 'Steam',
  GOG: 'GOG',
  EPIC: 'Epic Games Store',
  PLAYNITE: 'Playnite',
  OTHER: 'Outra fonte',
};

/** Abas da página do jogo (doc 03/17 §7). Só a Visão geral existe na Fase 4. */
export const GAME_TABS = [
  { id: 'visao-geral', label: 'Visão geral' },
  { id: 'jornada', label: 'Jornada' },
  { id: 'conclusoes', label: 'Conclusões' },
  { id: 'capturas', label: 'Capturas' },
  { id: 'conquistas', label: 'Conquistas' },
] as const;

export type GameTab = (typeof GAME_TABS)[number]['id'];
