import type { AchievementTier, ActivityType, FeedItem } from '../../domain/feed/types';
import { PLAY_MODE_LABELS } from '../journey/labels';

export const TIER_LABELS: Record<AchievementTier, string> = {
  BRONZE: 'Bronze',
  SILVER: 'Prata',
  GOLD: 'Ouro',
};

/** Nome e explicação de cada tipo, para a etapa de feed e as configurações. */
export const ACTIVITY_TYPE_INFO: Record<ActivityType, { label: string; description: string }> = {
  COMPLETION: { label: 'Conclusões', description: '"concluiu Far Cry 5"' },
  REPLAY_COMPLETION: {
    label: 'Replays concluídos',
    description: '"concluiu Far Cry 5 pela 2ª vez, em co-op"',
  },
  PLATFORM_ACHIEVEMENT: {
    label: 'Medalhas da plataforma',
    description: '"conquistou Anfitrião Bronze"',
  },
  LEVEL_UP: { label: 'Subidas de nível', description: '"chegou ao nível 12"' },
  GAME_ACHIEVEMENTS_DAILY: {
    label: 'Conquistas do jogo',
    description: '"desbloqueou 8 conquistas em Hades", agrupadas por jogo e dia',
  },
  GAME_STARTED: { label: 'Começou a jogar', description: '"começou a jogar Hades"' },
  GAME_ADDED: { label: 'Jogo adicionado', description: '"adicionou Hades à biblioteca"' },
  MOMENT: { label: 'Momentos', description: '"registrou um momento em Hades"' },
  CAPTURE: { label: 'Capturas', description: '"enviou uma captura de Hades"' },
};

function ordinalLabel(n: number): string {
  return `${String(n)}ª vez`;
}

/** A frase do card, sem o nome de quem fez (que vem antes). */
export function describeActivity(item: FeedItem): string {
  const title = item.game?.title ?? 'um jogo';
  switch (item.type) {
    case 'POST':
      return item.game ? `publicou sobre ${title}` : 'publicou';
    case 'COMPLETION':
      return `concluiu ${title}`;
    case 'REPLAY_COMPLETION': {
      const mode =
        item.mode && item.mode !== 'SOLO'
          ? `, em ${PLAY_MODE_LABELS[item.mode].toLocaleLowerCase('pt-BR')}`
          : '';
      return `concluiu ${title} pela ${ordinalLabel(item.ordinal ?? 2)}${mode}`;
    }
    case 'PLATFORM_ACHIEVEMENT':
      return `conquistou ${item.achievementName ?? 'uma medalha'}${item.tier ? ` ${TIER_LABELS[item.tier]}` : ''}`;
    case 'LEVEL_UP':
      return `chegou ao nível ${String(item.level ?? '')}`.trim();
    case 'GAME_ACHIEVEMENTS_DAILY': {
      const count = item.achievementCount ?? 0;
      return `desbloqueou ${String(count)} ${count === 1 ? 'conquista' : 'conquistas'} em ${title}`;
    }
    case 'GAME_STARTED':
      return `começou a jogar ${title}`;
    case 'GAME_ADDED':
      return `adicionou ${title} à biblioteca`;
    case 'MOMENT':
      return `registrou um momento em ${title}`;
    case 'CAPTURE':
      return `enviou uma captura de ${title}`;
  }
}
