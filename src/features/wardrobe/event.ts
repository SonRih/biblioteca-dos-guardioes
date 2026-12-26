import type { GameEvent } from '../../domain/wardrobe/wardrobe';
import { formatDayMonth } from '../../shared/format';
import cabra from '../../shared/arte/banner-cabra.webp';
import arraial from '../../shared/arte/banner-arraial.webp';
import pascoa from '../../shared/arte/banner-pascoa.webp';
import carnaval from '../../shared/arte/banner-carnaval.webp';

/** O que o app sabe de cada série de evento (ADR-094). Série desconhecida espera a próxima versão. */
interface EventInfo {
  art: string;
  /** De onde vem a skin, no cartão dela. */
  source: string;
  /** Depois de escolher o prêmio. */
  after: string;
}
const EVENTS: Record<string, EventInfo> = {
  ANO_DA_CABRA: {
    art: cabra,
    source: 'Prêmio do baú do Ano da Cabra.',
    after: 'Baú aberto. No ano que vem, a festa é de outro animal.',
  },
  CARNAVAL: {
    art: carnaval,
    source: 'Prêmio do baú do Carnaval.',
    after: 'Baú aberto. No próximo Carnaval, você escolhe outro prêmio.',
  },
  PASCOA: {
    art: pascoa,
    source: 'Prêmio do baú da Páscoa.',
    after: 'Baú aberto. Na próxima Páscoa, você escolhe outro prêmio.',
  },
  FESTA_JUNINA: {
    art: arraial,
    source: 'Prêmio do baú da Festa Junina.',
    after: 'Baú aberto. No próximo arraial, você escolhe outro prêmio.',
  },
};
export const eventInfo = (series: string | null): EventInfo | null => EVENTS[series ?? ''] ?? null;

/** Os eventos de missão que esta versão sabe mostrar, do mais próximo ao mais distante. */
export const questEvents = (events: readonly GameEvent[]): GameEvent[] =>
  events.filter((event) => event.kind === 'QUESTS' && eventInfo(event.series) !== null);

/** "De 30 de janeiro a 30 de março", "Até 30 de março" ou "Último dia". */
export function eventWhen(event: Pick<GameEvent, 'open' | 'startsOn' | 'endsOn'>, today: string) {
  if (!event.open) {
    return `De ${formatDayMonth(event.startsOn)} a ${formatDayMonth(event.endsOn)}`;
  }
  return event.endsOn === today ? 'Último dia' : `Até ${formatDayMonth(event.endsOn)}`;
}
