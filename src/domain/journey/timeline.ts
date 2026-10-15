import type { StatusEvent } from '../game/types';
import type { PartialDate } from '../library/types';
import { numberCompletions, type NumberedCompletion } from './completions';
import type { Journey, Moment, Session } from './types';

export type TimelineEntry =
  | { kind: 'session'; id: string; date: PartialDate; recordedAt: string; session: Session }
  | { kind: 'status'; id: string; date: PartialDate; recordedAt: string; event: StatusEvent }
  | {
      kind: 'completion';
      id: string;
      date: PartialDate;
      recordedAt: string;
      completion: NumberedCompletion;
    }
  | { kind: 'moment'; id: string; date: PartialDate; recordedAt: string; moment: Moment };

export interface TimelineGroup {
  /** Ano ("2026") ou "sem-data". */
  key: string;
  label: string;
  entries: TimelineEntry[];
}

function statusDate(event: StatusEvent): PartialDate {
  return event.localDate && event.datePrecision !== 'UNKNOWN'
    ? { date: event.localDate, precision: event.datePrecision }
    : { date: null, precision: 'UNKNOWN' };
}

const samePartialDate = (a: PartialDate, b: PartialDate) =>
  a.date === b.date && a.precision === b.precision;

/**
 * Linha do tempo unificada de um jogo: sessões, mudanças de status, conclusões
 * e momentos, do fato mais recente ao mais antigo (data parcial pelo início do
 * período; desempate pelo registro). Itens sem data ficam num grupo próprio, no
 * fim — nada é escondido (doc 18 §4.2).
 *
 * A mudança para Concluído que acompanha uma conclusão da mesma data não se
 * repete: a conclusão já conta essa história.
 */
export function buildTimeline(journey: Journey, history: StatusEvent[]): TimelineGroup[] {
  const completions = numberCompletions(journey.completions);
  const entries: TimelineEntry[] = [
    ...journey.sessions.map((session): TimelineEntry => ({
      kind: 'session',
      id: session.id,
      date: { date: session.localDate, precision: 'DAY' },
      recordedAt: session.createdAt,
      session,
    })),
    ...history
      .filter(
        (event) =>
          event.toStatus !== 'COMPLETED' ||
          !completions.some((completion) =>
            samePartialDate(completion.completedOn, statusDate(event)),
          ),
      )
      .map((event): TimelineEntry => ({
        kind: 'status',
        id: event.id,
        date: statusDate(event),
        recordedAt: event.occurredAt,
        event,
      })),
    ...completions.map((completion): TimelineEntry => ({
      kind: 'completion',
      id: completion.id,
      date: completion.completedOn,
      recordedAt: completion.createdAt,
      completion,
    })),
    ...journey.moments.map((moment): TimelineEntry => ({
      kind: 'moment',
      id: moment.id,
      date: moment.occurredOn,
      recordedAt: moment.createdAt,
      moment,
    })),
  ];

  entries.sort((a, b) => {
    const left = a.date.date ?? '';
    const right = b.date.date ?? '';
    if (left !== right) {
      return left < right ? 1 : -1;
    }
    return b.recordedAt.localeCompare(a.recordedAt);
  });

  const groups: TimelineGroup[] = [];
  for (const entry of entries) {
    const key = entry.date.date ? entry.date.date.slice(0, 4) : 'sem-data';
    const last = groups[groups.length - 1];
    if (last?.key === key) {
      last.entries.push(entry);
    } else {
      groups.push({ key, label: key === 'sem-data' ? 'Sem data' : key, entries: [entry] });
    }
  }
  return groups;
}
