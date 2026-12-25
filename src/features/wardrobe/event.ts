import type { GameEvent } from '../../domain/wardrobe/wardrobe';
import arte from '../../shared/arte/banner-lanternas.webp';

/** Arte de cada série de evento (ADR-094). */
export const EVENT_ART: Record<string, string> = { ANO_NOVO_CHINES: arte };

const DAY = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const dayMonth = (date: string) => DAY.format(new Date(`${date}T00:00:00Z`));

/** "Começa em 6 de fevereiro", "Até 21 de fevereiro" ou "Último dia". */
export function eventWhen(event: Pick<GameEvent, 'open' | 'startsOn' | 'endsOn'>, today: string) {
  if (!event.open) {
    return `De ${dayMonth(event.startsOn)} a ${dayMonth(event.endsOn)}`;
  }
  return event.endsOn === today ? 'Último dia' : `Até ${dayMonth(event.endsOn)}`;
}
