import type { LibraryItem } from '../library/library';
import type { Overview, YearRecap } from './types';

/**
 * Estilo de jogador (ADR-090, doc 18 regra 36): derivado e reconstruível, com critério declarado.
 * Cada sinal tem um mínimo de dados e uma referência; vale o que mais passa da referência. Sem
 * nenhum, é "Guardião completo". Não mede habilidade, não rende XP e não muda status.
 */
export const PLAYER_STYLES = {
  EXPLORADOR: { name: 'Explorador', motto: 'Muda de mundo antes de se acomodar.' },
  ESPECIALISTA: { name: 'Especialista', motto: 'Quando gosta, vai até o fundo.' },
  CONQUISTADOR: { name: 'Conquistador', motto: 'Começou, vai ver os créditos.' },
  COMPANHEIRO: { name: 'Companheiro', motto: 'Aventura boa é aventura dividida.' },
  COLECIONADOR: { name: 'Colecionador', motto: 'A próxima aventura já está na estante.' },
  GUARDIAO: { name: 'Guardião completo', motto: 'Um pouco de tudo, sem perder o rumo.' },
} as const;
export type PlayerStyleKey = keyof typeof PLAYER_STYLES;

export interface PlayerStyle {
  key: PlayerStyleKey;
  name: string;
  motto: string;
  /** O dado que levou ao estilo, para a pessoa conferir. */
  reason: string;
}

interface Signal {
  key: Exclude<PlayerStyleKey, 'GUARDIAO'>;
  /** Quanto passou da referência (1 = exatamente a referência). */
  strength: number;
  reason: string;
}

const percent = (value: number) => `${String(Math.round(value * 100))}%`;

function pick(signals: Signal[], fallback: string): PlayerStyle {
  const best = signals
    .filter((signal) => signal.strength >= 1)
    .sort((a, b) => b.strength - a.strength)[0];
  const key: PlayerStyleKey = best?.key ?? 'GUARDIAO';
  return { key, ...PLAYER_STYLES[key], reason: best?.reason ?? fallback };
}

/** Mais da metade das conclusões acompanhado (mínimo de 3 conclusões). */
function companionSignal(total: number, coop: number): Signal[] {
  return total >= 3
    ? [
        {
          key: 'COMPANHEIRO',
          strength: coop / total / 0.5,
          reason: `${percent(coop / total)} das suas conclusões foram em co-op.`,
        },
      ]
    : [];
}

/** Um jogo só com 40% do tempo ou mais (mínimo de 10 h). */
function specialistSignal(total: number, top: number, title: string): Signal[] {
  const share = total > 0 ? Math.min(1, top / total) : 0;
  return total >= 36_000
    ? [
        {
          key: 'ESPECIALISTA',
          strength: share / 0.4,
          reason: `${percent(share)} do seu tempo foi em ${title}.`,
        },
      ]
    : [];
}

/** Estilo do ano, só com o que o ano registrou. Jogos adicionados não contam: importar a conta
 * inteira num dia faria de todo mundo um colecionador. */
export function yearStyle(recap: YearRecap): PlayerStyle | null {
  const { completions, playtime } = recap.overview;
  const seconds = playtime.sessions_seconds + playtime.approx_seconds;
  if (completions.total === 0 && seconds === 0) {
    return null;
  }
  const signals = companionSignal(completions.total, completions.coop);
  const top = recap.top_games[0];
  if (top?.title) {
    signals.push(...specialistSignal(seconds, top.value ?? 0, top.title));
  }
  signals.push({
    key: 'CONQUISTADOR',
    strength: completions.unique_games / 12,
    reason: `${String(completions.unique_games)} jogos zerados: um por mês, ou mais.`,
  });
  const genres = recap.top_genres.filter((genre) => genre.key && (genre.value ?? 0) > 0);
  const inGenres = genres.reduce((sum, genre) => sum + (genre.value ?? 0), 0);
  if (genres.length >= 5 && inGenres > 0) {
    const biggest = (genres[0]?.value ?? 0) / inGenres;
    signals.push({
      key: 'EXPLORADOR',
      strength: 0.35 / Math.max(biggest, 0.01),
      reason: `Seu tempo se espalhou por ${String(genres.length)} gêneros, sem nenhum dominar.`,
    });
  }
  return pick(signals, 'Seu ano ficou equilibrado entre jogos, gêneros e companhia.');
}

type StyleItem = Pick<
  LibraryItem,
  'title' | 'status' | 'trackingMode' | 'genreIds' | 'completionCount' | 'playtimeSeconds'
>;

export interface ProfileAttribute {
  key: 'exploracao' | 'conclusao' | 'variedade' | 'parceria';
  label: string;
  /** 0–1: proporção real, nunca uma nota inventada. */
  value: number;
  detail: string;
}

/** Já saiu da fila: declarado como outra coisa, concluído alguma vez ou com tempo jogado. */
const played = (item: StyleItem) =>
  item.status !== 'BACKLOG' || item.completionCount > 0 || item.playtimeSeconds > 0;

/** Ficha do Guardião: quatro proporções da biblioteca, cada uma com a conta à vista. */
export function profileAttributes(
  items: readonly StyleItem[],
  completions: Overview['completions'] | undefined,
): ProfileAttribute[] {
  const started = items.filter(played);
  const withEnding = started.filter((item) => item.trackingMode !== 'OPEN_ENDED');
  const finished = withEnding.filter((item) => item.completionCount > 0).length;
  const all = new Set(items.flatMap((item) => item.genreIds));
  const seen = new Set(started.flatMap((item) => item.genreIds));
  const rows: (Omit<ProfileAttribute, 'value'> & { part: number; whole: number })[] = [
    {
      key: 'exploracao',
      label: 'Exploração',
      part: started.length,
      whole: items.length,
      detail: `Você já jogou ${String(started.length)} dos ${String(items.length)} jogos da estante`,
    },
    {
      key: 'conclusao',
      label: 'Conclusão',
      part: finished,
      whole: withEnding.length,
      detail: `Zerou ${String(finished)} dos ${String(withEnding.length)} jogos com final que começou`,
    },
    {
      key: 'variedade',
      label: 'Variedade',
      part: seen.size,
      whole: all.size,
      detail: `Jogou ${String(seen.size)} dos ${String(all.size)} gêneros que tem`,
    },
    {
      key: 'parceria',
      label: 'Parceria',
      part: completions?.coop ?? 0,
      whole: completions?.total ?? 0,
      detail: `${String(completions?.coop ?? 0)} das ${String(completions?.total ?? 0)} conclusões foram em co-op`,
    },
  ];
  return rows
    .filter((row) => row.whole > 0)
    .map(({ part, whole, ...row }) => ({ ...row, value: Math.min(1, part / whole) }));
}

/** Estilo da vida toda, a partir da biblioteca e das conclusões. */
export function lifetimeStyle(
  items: readonly StyleItem[],
  completions: Overview['completions'] | undefined,
): PlayerStyle | null {
  if (!items.some(played)) {
    return null;
  }
  const attributes = profileAttributes(items, completions);
  const value = (key: ProfileAttribute['key']) =>
    attributes.find((attribute) => attribute.key === key)?.value ?? 0;
  const finished = items.filter((item) => item.completionCount > 0).length;
  const seconds = items.reduce((sum, item) => sum + item.playtimeSeconds, 0);
  const top = [...items].sort((a, b) => b.playtimeSeconds - a.playtimeSeconds)[0];
  const signals = [
    ...companionSignal(completions?.total ?? 0, completions?.coop ?? 0),
    ...specialistSignal(seconds, top?.playtimeSeconds ?? 0, top?.title ?? ''),
  ];
  if (finished >= 10) {
    signals.push({
      key: 'CONQUISTADOR',
      strength: value('conclusao') / 0.6,
      reason: `Você zerou ${percent(value('conclusao'))} dos jogos com final que começou.`,
    });
  }
  const genres = new Set(items.filter(played).flatMap((item) => item.genreIds)).size;
  signals.push({
    key: 'EXPLORADOR',
    strength: genres / 12,
    reason: `Você já jogou ${String(genres)} gêneros diferentes.`,
  });
  if (items.length >= 50) {
    signals.push({
      key: 'COLECIONADOR',
      strength: (1 - value('exploracao')) / 0.5,
      reason: `${percent(1 - value('exploracao'))} da sua estante ainda espera a primeira partida.`,
    });
  }
  return pick(signals, 'Sua jornada é equilibrada entre jogos, gêneros e companhia.');
}
