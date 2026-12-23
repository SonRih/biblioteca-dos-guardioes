import { describe, expect, it } from 'vitest';

import { activityInsights } from './activity-insights';
import type { Heatmap } from './types';

const day = (date: string, events = 1) => ({
  date,
  events,
  minutes: null,
  by_type: {},
  completed: [],
});

describe('leituras do mapa de atividade', () => {
  it('sequência atual conta até hoje ou ontem; mês e dia da semana mais ativos', () => {
    const data: Heatmap = {
      year: 2026,
      days: [day('2026-12-20'), day('2026-12-21'), day('2026-12-22'), day('2026-03-01')],
      active_days: 4,
      total_minutes: 90,
      longest_streak: 3,
      excluded: { imports: 0, partial: 0 },
    };
    const insights = activityInsights(data, '2026-12-23');
    expect(insights.currentStreak).toBe(3);
    expect(insights.busiestMonth).toEqual({ month: 11, days: 3 });
    expect(activityInsights(data, '2026-12-25').currentStreak).toBe(0);
  });
});
