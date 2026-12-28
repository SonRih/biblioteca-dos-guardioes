import type { FeedItem } from './types';

/** Um cartão do feed: uma atividade ou vários jogos adicionados pela mesma pessoa no mesmo dia. */
export type FeedEntry =
  { kind: 'item'; item: FeedItem } | { kind: 'added'; items: [FeedItem, ...FeedItem[]] };

export interface FeedDay {
  /** AAAA-MM-DD no fuso de quem está vendo. */
  day: string;
  entries: FeedEntry[];
}

const localDay = (iso: string) => {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/** Agrupa por dia, na ordem recebida, e junta os jogos adicionados: dez jogos não são dez cartões. */
export function groupFeed(items: FeedItem[]): FeedDay[] {
  const days: FeedDay[] = [];
  for (const item of items) {
    const day = localDay(item.occurredAt);
    let current = days.at(-1);
    if (current?.day !== day) {
      current = { day, entries: [] };
      days.push(current);
    }
    if (item.type === 'GAME_ADDED') {
      const index = current.entries.findIndex((entry) => {
        const first = entry.kind === 'item' ? entry.item : entry.items[0];
        return first.type === 'GAME_ADDED' && first.author.userId === item.author.userId;
      });
      const found = current.entries[index];
      if (found) {
        current.entries[index] = {
          kind: 'added',
          items: found.kind === 'item' ? [found.item, item] : [...found.items, item],
        };
        continue;
      }
    }
    current.entries.push({ kind: 'item', item });
  }
  return days;
}
