import { useEffect, useState } from 'react';

import { NO_FILTER, type FeedScope, type GalleryFilter } from '../../domain/feed/types';
import { Button } from '../../shared/ui/Button';
import { Input } from '../../shared/ui/Input';
import { Select } from '../../shared/ui/Select';
import { useAccount, useCurrentUserId } from '../account/account-queries';
import { useFriends } from '../friends/use-social';

const TYPING_MS = 300;
const RATINGS = [9, 8, 7, 5];

/** Filtros das abas Capturas e Análises (ADR-115): jogo, pessoa e, nas análises, a nota. */
export function GalleryFilters({
  scope,
  value,
  onChange,
  ratings = false,
}: {
  scope: FeedScope;
  value: GalleryFilter;
  onChange: (next: GalleryFilter) => void;
  ratings?: boolean;
}) {
  const userId = useCurrentUserId();
  const account = useAccount();
  const friends = useFriends();
  const [text, setText] = useState(value.query);
  useEffect(() => {
    if (text === value.query) return undefined;
    const timer = window.setTimeout(() => {
      onChange({ ...value, query: text });
    }, TYPING_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [text, value, onChange]);
  const people = [
    ...(scope === 'FRIENDS' || !account.data ? [] : [{ id: userId, name: 'Você' }]),
    ...(friends.data ?? []).map((friend) => ({ id: friend.userId, name: friend.displayName })),
  ];
  const active = value.userId !== null || value.query !== '' || value.minRating !== null;
  return (
    <div role="group" aria-label="Filtros" className="flex flex-wrap items-end gap-3">
      <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm sm:max-w-72">
        <span className="text-muted">Jogo</span>
        <Input
          type="search"
          value={text}
          maxLength={80}
          placeholder="Nome do jogo"
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
      </label>
      {scope !== 'ME' && people.length > 1 && (
        <label className="flex min-w-40 flex-col gap-1 text-sm">
          <span className="text-muted">De quem</span>
          <Select
            value={value.userId ?? ''}
            onChange={(event) => {
              onChange({ ...value, userId: event.target.value || null });
            }}
          >
            <option value="">Todos</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </Select>
        </label>
      )}
      {ratings && (
        <label className="flex min-w-36 flex-col gap-1 text-sm">
          <span className="text-muted">Nota</span>
          <Select
            value={value.minRating ?? ''}
            onChange={(event) => {
              onChange({ ...value, minRating: Number(event.target.value) || null });
            }}
          >
            <option value="">Qualquer nota</option>
            {RATINGS.map((rating) => (
              <option key={rating} value={rating}>
                {rating} ou mais
              </option>
            ))}
          </Select>
        </label>
      )}
      {active && (
        <Button
          variant="ghost"
          onClick={() => {
            setText('');
            onChange(NO_FILTER);
          }}
        >
          Limpar
        </Button>
      )}
    </div>
  );
}
