import type { GameEvent } from '../../domain/wardrobe/wardrobe';
import { formatDayMonth } from '../../shared/format';
import cabra from '../../shared/arte/banner-cabra.webp';
import arraial from '../../shared/arte/banner-arraial.webp';
import pascoa from '../../shared/arte/banner-pascoa.webp';
import carnaval from '../../shared/arte/banner-carnaval.webp';
import folclore from '../../shared/arte/banner-folclore.webp';
import halloween from '../../shared/arte/banner-halloween.webp';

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
    after: 'Baú aberto. No próximo Carnaval, a skin é outra.',
  },
  PASCOA: {
    art: pascoa,
    source: 'Prêmio do baú da Páscoa.',
    after: 'Baú aberto. Na próxima Páscoa, a skin é outra.',
  },
  FESTA_JUNINA: {
    art: arraial,
    source: 'Prêmio do baú da Festa Junina.',
    after: 'Baú aberto. No próximo arraial, a skin é outra.',
  },
  FOLCLORE: {
    art: folclore,
    source: 'Prêmio do baú do Folclore.',
    after: 'Baú aberto. No próximo agosto, a lenda é outra.',
  },
  HALLOWEEN: {
    art: halloween,
    source: 'Prêmio do baú do Halloween.',
    after: 'Baú aberto. No próximo Halloween, a skin é outra.',
  },
};
export const eventInfo = (series: string | null): EventInfo | null => EVENTS[series ?? ''] ?? null;

/** Os eventos de missão que esta versão sabe mostrar, do mais próximo ao mais distante. */
export const questEvents = (events: readonly GameEvent[]): GameEvent[] =>
  events.filter((event) => event.kind === 'QUESTS' && eventInfo(event.series) !== null);

/** "De 30 de janeiro a 30 de março", "Até 30 de março" ou "Último dia". */
export function eventWhen(
  { open, startsOn, endsOn }: Pick<GameEvent, 'open' | 'startsOn' | 'endsOn'>,
  today: string,
) {
  if (endsOn === null) return 'Sem prazo';
  if (!open) return `De ${formatDayMonth(startsOn)} a ${formatDayMonth(endsOn)}`;
  return endsOn === today ? 'Último dia' : `Até ${formatDayMonth(endsOn)}`;
}
