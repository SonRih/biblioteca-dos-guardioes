import type { Heatmap } from './types';

/**
 * Leituras do mapa de atividade (pedido do dono, 23/12: informação ao lado do mapa). Tudo derivado
 * dos dias que o banco já devolveu; nada novo é inferido sobre status ou conclusões.
 */
export interface ActivityInsights {
  activeDays: number;
  longestStreak: number;
  /** Dias seguidos até hoje (ou até ontem, se hoje ainda não teve registro). */
  currentStreak: number;
  /** Mês com mais dias ativos (0–11) e quantos. */
  busiestMonth: { month: number; days: number } | null;
  /** Dia da semana com mais dias ativos (0 = domingo). */
  busiestWeekday: { weekday: number; days: number } | null;
  completedGames: number;
  sessionMinutes: number;
}

const addDays = (date: string, delta: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + delta * 86_400_000).toISOString().slice(0, 10);

export function activityInsights(data: Heatmap, today: string): ActivityInsights {
  const active = data.days.filter((day) => day.events > 0);
  const dates = new Set(active.map((day) => day.date));
  let cursor = dates.has(today) ? today : addDays(today, -1);
  let currentStreak = 0;
  while (dates.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }
  const months = new Array<number>(12).fill(0);
  const weekdays = new Array<number>(7).fill(0);
  for (const day of active) {
    const date = new Date(`${day.date}T00:00:00Z`);
    months[date.getUTCMonth()] = (months[date.getUTCMonth()] ?? 0) + 1;
    weekdays[date.getUTCDay()] = (weekdays[date.getUTCDay()] ?? 0) + 1;
  }
  const top = (values: number[]) => {
    const max = Math.max(0, ...values);
    return max > 0 ? { index: values.indexOf(max), value: max } : null;
  };
  const month = top(months);
  const weekday = top(weekdays);
  return {
    activeDays: data.active_days,
    longestStreak: data.longest_streak,
    currentStreak,
    busiestMonth: month && { month: month.index, days: month.value },
    busiestWeekday: weekday && { weekday: weekday.index, days: weekday.value },
    completedGames: new Set(
      data.days.flatMap((day) => day.completed.map((game) => game.user_game_id)),
    ).size,
    sessionMinutes: data.total_minutes,
  };
}
