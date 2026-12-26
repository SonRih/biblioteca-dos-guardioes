import type { Overview, YearRecap } from '../../domain/stats/types';
import { bucketLabels, formatCount, formatTime, plural } from './format';

export const played = (overview: YearRecap['overview']) =>
  overview.playtime.sessions_seconds + overview.playtime.approx_seconds;

/** Diferença para o ano anterior, por extenso e sem tom de cobrança. */
export function versus(
  current: number,
  before: number,
  format: (v: number) => string,
  year: number,
) {
  if (current === before) {
    return `o mesmo que em ${String(year - 1)}`;
  }
  return `${current > before ? '+' : '−'}${format(Math.abs(current - before))} em relação a ${String(year - 1)}`;
}

/** Frases do resumo: o que o ano foi, só com o que aconteceu (nada inferido). */
export function recapSentences(recap: YearRecap): string[] {
  const { overview, previous, completions, playtime, year } = recap;
  const sentences: string[] = [];
  const time = played(overview);
  if (time > 0) {
    sentences.push(
      `Você jogou ${formatTime(time)} em ${plural(overview.playtime.session_count, 'sessão', 'sessões')} (${versus(time, played(previous), formatTime, year)}).`,
    );
  }
  if (completions.total > 0) {
    const coop = (completions.by_mode.COOP_LOCAL ?? 0) + (completions.by_mode.COOP_ONLINE ?? 0);
    sentences.push(
      `Foram ${plural(completions.total, 'conclusão', 'conclusões')} em ${plural(completions.unique_games, 'jogo', 'jogos')}${completions.replays > 0 ? ` (${plural(completions.replays, 'replay', 'replays')})` : ''}${coop > 0 ? `; ${formatCount(coop)} em co-op` : ''}.`,
    );
  }
  const best = [...playtime.series].sort((a, b) => b.seconds - a.seconds)[0];
  if (best && best.seconds > 0) {
    sentences.push(`Seu mês mais jogado foi ${bucketLabels(best.start, 'month').label}.`);
  }
  const top = recap.year_games[0];
  if (top?.title && top.value) {
    sentences.push(`O jogo do ano, em horas: ${top.title}, com ${formatTime(top.value)}.`);
  }
  if (recap.activity.active_days > 0) {
    sentences.push(`Foram ${plural(recap.activity.active_days, 'dia ativo', 'dias ativos')}.`);
  }
  return sentences;
}

/**
 * Crônica do Início (doc 18 §2): frases curtas sobre o mês e o ano, leves e
 * pessoais. Só fatos registrados; mês sem nada não vira cobrança.
 */
export function chronicleSentences(
  month: Overview,
  year: Overview,
  labels: { month: string; year: number },
): string[] {
  const sentences: string[] = [];
  const monthTime = played(month);
  const monthDone = month.completions.unique_games;
  if (monthTime > 0 || monthDone > 0) {
    const parts = [
      monthTime > 0 &&
        `jogou ${formatTime(monthTime)} em ${plural(month.playtime.session_count, 'sessão', 'sessões')}`,
      monthDone > 0 && `zerou ${plural(monthDone, 'jogo', 'jogos')}`,
    ].filter(Boolean);
    sentences.push(`Em ${labels.month}, você ${parts.join(' e ')}.`);
  }
  if (month.library.added_in_period > 0) {
    sentences.push(
      `${plural(month.library.added_in_period, 'jogo novo entrou', 'jogos novos entraram')} na sua biblioteca este mês.`,
    );
  }
  if (year.completions.total > 0) {
    const coop = year.completions.coop;
    sentences.push(
      `Em ${String(labels.year)}, você concluiu ${plural(year.completions.unique_games, 'jogo', 'jogos')}${coop > 0 ? `, ${formatCount(coop)} em co-op` : ''}${played(year) > 0 ? `, e somou ${formatTime(played(year))} de jogo` : ''}.`,
    );
  } else if (played(year) > 0) {
    sentences.push(`Em ${String(labels.year)}, você somou ${formatTime(played(year))} de jogo.`);
  }
  return sentences;
}
