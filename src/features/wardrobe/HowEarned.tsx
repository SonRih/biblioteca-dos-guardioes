import type { WardrobePiece, WardrobeSkin } from '../../domain/wardrobe/wardrobe';
import { formatInstantDate } from '../../shared/format';
import { eventInfo } from './event';
import { QuestList } from './QuestList';

/** Peça já ganha: as missões cumpridas ficam no cartão, como as de quem ainda falta (ADR-112). */
export function HowEarned({ item }: { item: WardrobeSkin | WardrobePiece }) {
  if (!item.unlockedAt) return null;
  if (item.quests.length > 0) return <QuestList quests={item.quests} dated />;
  const source = 'eventSeries' in item ? eventInfo(item.eventSeries)?.source : null;
  return (
    <p className="text-sm text-emerald-300">
      {source ?? `Com você desde ${formatInstantDate(item.unlockedAt)}`}
    </p>
  );
}
