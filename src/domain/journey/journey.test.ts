import { describe, expect, it } from 'vitest';

import type { StatusEvent } from '../game/types';
import { deletionNeedsNewStatus, numberCompletions, ordinalLabel } from './completions';
import { comparePartialDates, partialDateFromParts, todayIn, todayParts } from './dates';
import { durationFromParts, participantNameSchema, sessionFormSchema } from './schemas';
import { buildTimeline } from './timeline';
import type { Completion, Journey } from './types';

const TODAY = '2026-10-15';

function completion(
  id: string,
  date: string | null,
  precision: Completion['completedOn']['precision'],
  createdAt: string,
): Completion {
  return {
    id,
    completedOn: { date, precision },
    kind: 'MAIN',
    mode: 'SOLO',
    platformId: null,
    durationSeconds: null,
    rating: null,
    notes: null,
    visibility: 'PRIVATE',
    participants: [],
    createdAt,
  };
}

describe('datas parciais', () => {
  it('normaliza mês e ano para o início do período', () => {
    expect(
      partialDateFromParts({ precision: 'MONTH', day: '', month: '3', year: '2015' }, TODAY),
    ).toEqual({ ok: true, value: { date: '2015-03-01', precision: 'MONTH' } });
    expect(
      partialDateFromParts({ precision: 'YEAR', day: '', month: '', year: '2015' }, TODAY),
    ).toEqual({ ok: true, value: { date: '2015-01-01', precision: 'YEAR' } });
    expect(
      partialDateFromParts({ precision: 'UNKNOWN', day: '', month: '', year: '' }, TODAY),
    ).toEqual({ ok: true, value: { date: null, precision: 'UNKNOWN' } });
  });

  it('recusa futuro, ano curto e antes de 1970', () => {
    expect(partialDateFromParts({ ...todayParts(TODAY), day: '2026-10-16' }, TODAY).ok).toBe(false);
    expect(
      partialDateFromParts({ precision: 'MONTH', day: '', month: '11', year: '2026' }, TODAY).ok,
    ).toBe(false);
    expect(
      partialDateFromParts({ precision: 'YEAR', day: '', month: '', year: '25' }, TODAY).ok,
    ).toBe(false);
    expect(
      partialDateFromParts({ precision: 'YEAR', day: '', month: '', year: '1969' }, TODAY).ok,
    ).toBe(false);
  });

  it('"hoje" respeita o fuso do usuário e tolera fuso inválido', () => {
    const instant = new Date('2026-10-15T01:30:00Z');
    expect(todayIn('America/Sao_Paulo', instant)).toBe('2026-10-14');
    expect(todayIn('Asia/Tokyo', instant)).toBe('2026-10-15');
    expect(todayIn('Fuso/Inexistente', instant)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('ordena pelo início do período, sem data por último', () => {
    const dates = [
      { date: null, precision: 'UNKNOWN' as const },
      { date: '2015-01-01', precision: 'YEAR' as const },
      { date: '2014-06-01', precision: 'MONTH' as const },
    ];
    expect([...dates].sort(comparePartialDates).map((value) => value.date)).toEqual([
      '2014-06-01',
      '2015-01-01',
      null,
    ]);
  });
});

describe('conclusões', () => {
  it('ordinal derivado pela data do fato; desempate pelo registro; sem data por último', () => {
    const numbered = numberCompletions([
      completion('c', null, 'UNKNOWN', '2020-01-01T00:00:00Z'),
      completion('b', '2024-03-01', 'MONTH', '2024-03-20T00:00:00Z'),
      completion('a', '2015-01-01', 'YEAR', '2026-10-01T00:00:00Z'),
      completion('a2', '2015-01-01', 'YEAR', '2026-10-02T00:00:00Z'),
    ]);
    expect(numbered.map((item) => [item.id, ordinalLabel(item)])).toEqual([
      ['a', '1ª conclusão'],
      ['a2', '2ª — replay'],
      ['b', '3ª — replay'],
      ['c', '4ª — replay'],
    ]);
  });

  it('só a última conclusão de um jogo Concluído exige novo status', () => {
    expect(deletionNeedsNewStatus('COMPLETED', 1)).toBe(true);
    expect(deletionNeedsNewStatus('COMPLETED', 2)).toBe(false);
    expect(deletionNeedsNewStatus('PLAYING', 1)).toBe(false);
  });
});

describe('formulário de sessão', () => {
  const base = { localDate: TODAY, hours: '', minutes: '', platformId: '', note: '' };

  it('converte horas e minutos em segundos', () => {
    expect(durationFromParts('1', '30')).toBe(5400);
    expect(durationFromParts('', '45')).toBe(2700);
  });

  it('exige pelo menos 1 minuto e no máximo 24 h', () => {
    expect(sessionFormSchema.safeParse(base).success).toBe(false);
    expect(sessionFormSchema.safeParse({ ...base, minutes: '1' }).success).toBe(true);
    expect(sessionFormSchema.safeParse({ ...base, hours: '24' }).success).toBe(true);
    expect(sessionFormSchema.safeParse({ ...base, hours: '24', minutes: '1' }).success).toBe(false);
    expect(sessionFormSchema.safeParse({ ...base, hours: 'x' }).success).toBe(false);
  });

  it('participante: nome livre de 1 a 80, sem quebras de linha', () => {
    expect(participantNameSchema.parse('  Bruno  ')).toBe('Bruno');
    expect(participantNameSchema.safeParse('').success).toBe(false);
    expect(participantNameSchema.safeParse('a'.repeat(81)).success).toBe(false);
    expect(participantNameSchema.safeParse('Ana\nBia').success).toBe(false);
  });
});

describe('linha do tempo', () => {
  const event = (
    id: string,
    toStatus: StatusEvent['toStatus'],
    localDate: string | null,
  ): StatusEvent => ({
    id,
    fromStatus: 'PLAYING',
    toStatus,
    holdReason: null,
    note: null,
    occurredAt: '2026-10-01T12:00:00Z',
    localDate,
    datePrecision: localDate ? 'DAY' : 'UNKNOWN',
  });

  it('agrupa por ano, mais recente primeiro, e põe "Sem data" no fim', () => {
    const journey: Journey = {
      userGameId: 'ug',
      sessions: [
        {
          id: 's1',
          localDate: '2026-10-10',
          durationSeconds: 3600,
          platformId: null,
          note: null,
          createdAt: '2026-10-10T20:00:00Z',
        },
      ],
      completions: [
        completion('c1', '2015-01-01', 'YEAR', '2026-10-01T00:00:00Z'),
        completion('c2', null, 'UNKNOWN', '2026-10-02T00:00:00Z'),
      ],
      moments: [],
      captures: [],
      achievements: [],
    };
    const groups = buildTimeline(journey, [event('e1', 'ON_HOLD', '2026-10-12')]);
    expect(groups.map((group) => group.label)).toEqual(['2026', '2015', 'Sem data']);
    expect(groups[0]?.entries.map((entry) => entry.kind)).toEqual(['status', 'session']);
  });

  it('não repete a mudança para Concluído que acompanha a conclusão da mesma data', () => {
    const journey: Journey = {
      userGameId: 'ug',
      sessions: [],
      completions: [completion('c1', '2026-10-05', 'DAY', '2026-10-05T00:00:00Z')],
      moments: [],
      captures: [],
      achievements: [],
    };
    const groups = buildTimeline(journey, [event('e1', 'COMPLETED', '2026-10-05')]);
    expect(groups.flatMap((group) => group.entries.map((entry) => entry.kind))).toEqual([
      'completion',
    ]);
  });
});
