import { z } from 'zod';

/** O que as missões medem (ADR-094, ADR-125). Quem conta é o servidor; aqui só se lê e se explica. */
const QUEST_METRICS = [
  'GAMES',
  'COOP_GAMES',
  'GENRES',
  'HIGH_RATED',
  'REPLAYS',
  'DECADES',
  'MEMORIES',
  'SESSIONS',
  'HOURS',
  'RETRO_GAMES',
  'NEW_GAMES',
  'BACKLOG_GAMES',
  'FRANCHISE_GAMES',
  'FULL_GAMES',
  'LONG_GAMES',
  'PLATFORMS',
  'SQUAD',
  'STORIES',
  'DAYS',
  'LONG_SESSIONS',
  /** Medida que esta versão do app ainda não conhece. */
  'UNKNOWN',
] as const;

export const questSchema = z.object({
  key: z.string(),
  metric: z.enum(QUEST_METRICS).catch('UNKNOWN'),
  genres: z.array(z.string()).nullable(),
  value: z.number(),
  target: z.number(),
  done: z.boolean(),
  /** Só nas já resgatadas (ADR-112): o dia em que a meta foi alcançada. */
  reached_on: z.string().nullish(),
});
export type Quest = z.infer<typeof questSchema>;

const GENRE_LABELS: Record<string, string> = {
  strategy: 'estratégia',
  'real-time-strategy-rts': 'estratégia',
  'turn-based-strategy-tbs': 'estratégia',
  tactical: 'estratégia',
  'role-playing-rpg': 'RPG',
  shooter: 'tiro',
  puzzle: 'quebra-cabeça',
  'point-and-click': 'point-and-click',
  'visual-novel': 'visual novel',
  racing: 'corrida',
  sport: 'esporte',
  adventure: 'aventura',
  platform: 'plataforma',
  indie: 'produção independente',
  simulator: 'simulação',
  fighting: 'luta',
  'hack-and-slash-beat-em-up': 'hack and slash',
  'card-and-board-game': 'cartas e tabuleiro',
  'quiz-trivia': 'quiz',
  music: 'música',
  arcade: 'arcade',
};
const either = new Intl.ListFormat('pt-BR', { type: 'disjunction' });
const genreList = (genres: readonly string[]) =>
  either.format([...new Set(genres.map((slug) => GENRE_LABELS[slug] ?? slug))]);

/** O nome de cada missão do evento, no tema da festa. */
const QUEST_TITLES: Record<string, string> = {
  CABRA_PASSOS: 'Passo firme',
  CABRA_VISTA: 'Vista da montanha',
  CABRA_CUME: 'Chegar ao cume',
  CARNAVAL_BLOCO: 'Esquenta do bloco',
  CARNAVAL_FOTO: 'Foto da folia',
  CARNAVAL_APOTEOSE: 'Apoteose',
  PASCOA_CACA: 'Caça aos ovos',
  PASCOA_CESTA: 'Foto da cesta',
  PASCOA_OVO: 'O ovo dourado',
  ARRAIAL_QUADRILHA: 'Balancê da quadrilha',
  ARRAIAL_RETRATO: 'Retrato do arraial',
  ARRAIAL_FOGUEIRA: 'Pular a fogueira',
  FOLCLORE_RASTRO: 'Seguir o rastro na mata',
  FOLCLORE_CAUSO: 'Contar um causo',
  FOLCLORE_VENTO: 'Prender o vento na garrafa',
  HALLOWEEN_RONDA: 'Ronda das abóboras',
  HALLOWEEN_RETRATO: 'Retrato assombrado',
  HALLOWEEN_VELA: 'Última vela acesa',
};
export const questTitle = (quest: Quest): string | null => QUEST_TITLES[quest.key] ?? null;

/** A etapa em português: "Zerar 5 jogos de tiro". */
export function questLabel({ metric, target, genres }: Quest): string {
  const n = String(target);
  const one = target === 1;
  const games = one ? '1 jogo' : `${n} jogos`;
  switch (metric) {
    case 'GAMES':
      return genres ? `Zerar ${games} de ${genreList(genres)}` : `Zerar ${games}`;
    case 'COOP_GAMES':
      return `Zerar ${games} em co-op`;
    case 'GENRES':
      return `Zerar jogos de ${n} gêneros diferentes`;
    case 'HIGH_RATED':
      return `Zerar ${games} e dar nota 9 ou mais`;
    case 'REPLAYS':
      return `Zerar de novo ${games}`;
    case 'DECADES':
      return `Zerar jogos lançados em ${n} décadas diferentes`;
    case 'RETRO_GAMES':
      return `Zerar ${games} com 15 anos ou mais de lançamento`;
    case 'NEW_GAMES':
      return `Zerar ${games} no primeiro ano de lançamento`;
    case 'BACKLOG_GAMES':
      return `Zerar ${games} que ${one ? 'esperava' : 'esperavam'} na biblioteca há um mês ou mais`;
    case 'FRANCHISE_GAMES':
      return `Zerar ${games} da mesma franquia`;
    case 'FULL_GAMES':
      return `Zerar ${games} em 100% ou como desafio`;
    case 'LONG_GAMES':
      return `Zerar ${games} de 30 horas ou mais`;
    case 'PLATFORMS':
      return `Zerar jogos em ${n} plataformas diferentes`;
    case 'SQUAD':
      return `Zerar em co-op com ${n} companheiros diferentes`;
    case 'STORIES':
      return `Zerar ${games} e escrever uma observação ou resenha`;
    case 'MEMORIES':
      return one ? 'Guardar 1 momento ou captura' : `Guardar ${n} momentos ou capturas`;
    case 'SESSIONS':
      return `Registrar ${n} sessões de 15 minutos ou mais`;
    case 'LONG_SESSIONS':
      return `Registrar ${n} sessões de 2 horas ou mais`;
    case 'DAYS':
      return `Jogar em ${n} dias diferentes`;
    case 'HOURS':
      return `Registrar ${n} horas de sessão`;
    case 'UNKNOWN':
      return 'Etapa nova: recarregue a página para ver';
  }
}

/** Quanto da missão inteira já foi feito, de 0 a 1. */
export const questsProgress = (quests: readonly Quest[]): number =>
  quests.length === 0
    ? 0
    : quests.reduce((sum, { value, target }) => sum + Math.min(1, value / target), 0) /
      quests.length;
