import {
  companionKey,
  companionLabel,
  findCompanionByName,
  type Companion,
} from '../../../domain/companions/types';
import type { ParticipantInviteStatus } from '../../../domain/journey/types';
import type { Friend } from '../../../domain/social/types';
import { Button } from '../../../shared/ui/Button';
import { Input } from '../../../shared/ui/Input';
import { CompanionBadge } from '../../companions/CompanionBadge';

const STATUS_LABELS: Record<ParticipantInviteStatus, string> = {
  PENDING: 'convite pendente',
  ACCEPTED: 'aceitou',
  DECLINED: 'recusou',
};

const SUGGESTIONS = 6;

interface PickerProps {
  id: string;
  query: string;
  onQuery: (value: string) => void;
  error?: string | undefined;
  companions: readonly Companion[];
  friends: readonly Friend[];
  /** Nomes por texto (companheiros sem conta). */
  participants: readonly string[];
  /** Amigos do site marcados (recebem convite). */
  friendIds: readonly string[];
  statusOf: (userId: string) => ParticipantInviteStatus | undefined;
  onAddName: () => void;
  onAddCompanion: (companion: Companion) => void;
  onAddFriend: (friend: Friend) => void;
  onRemoveName: (name: string) => void;
  onRemoveFriend: (userId: string) => void;
}

/**
 * Seletor "Com quem?" (14.2A): companheiros cadastrados com busca, amigos do app marcados "no app"
 * e "+ Novo companheiro" ali mesmo. Companheiro ligado a um amigo segue o convite com aceite.
 */
export function CompanionPicker({
  id,
  query,
  onQuery,
  error,
  companions,
  friends,
  participants,
  friendIds,
  statusOf,
  onAddName,
  onAddCompanion,
  onAddFriend,
  onRemoveName,
  onRemoveFriend,
}: PickerProps) {
  const key = companionKey(query);
  const linkedFriendIds = new Set(
    companions.flatMap((item) => (item.linkedUserId ? [item.linkedUserId] : [])),
  );
  const selectedKeys = new Set(participants.map(companionKey));
  const isSelected = (item: Companion) =>
    selectedKeys.has(companionKey(item.name)) ||
    (item.linkedUserId !== null && friendIds.includes(item.linkedUserId));

  const matchingCompanions = companions
    .filter((item) => !isSelected(item))
    .filter(
      (item) =>
        key === '' ||
        companionKey(item.name).includes(key) ||
        companionKey(item.nickname ?? '').includes(key),
    );
  const matchingFriends = friends
    .filter((friend) => !linkedFriendIds.has(friend.userId) && !friendIds.includes(friend.userId))
    .filter(
      (friend) =>
        key === '' ||
        companionKey(friend.displayName).includes(key) ||
        companionKey(friend.username).includes(key),
    );
  const suggestions = [
    ...matchingCompanions.map((item) => ({ type: 'companion' as const, item })),
    ...matchingFriends.map((item) => ({ type: 'friend' as const, item })),
  ].slice(0, SUGGESTIONS);

  const typed = query.trim();
  const exists = typed !== '' && findCompanionByName(companions, typed) !== undefined;
  const selectedFriends = friendIds.map((userId) => ({
    userId,
    friend: friends.find((friend) => friend.userId === userId),
  }));
  const hasSelection = participants.length > 0 || friendIds.length > 0;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={`${id}-participante`} className="text-sm font-medium">
        Com quem? (opcional)
      </label>
      <p id={`${id}-participante-dica`} className="text-xs text-muted">
        Escolha quem jogou com você. Nomes só ficam visíveis para você; amigos do app recebem um
        convite e só aparecem para os outros se aceitarem.
      </p>
      {hasSelection && (
        <ul aria-label="Participantes" className="flex flex-wrap gap-2">
          {participants.map((name) => {
            const companion = findCompanionByName(companions, name);
            return (
              <li
                key={`n-${name}`}
                className="flex items-center gap-1 rounded-full border border-border-strong py-0.5 pl-3 pr-1 text-sm"
              >
                {companion?.icon && <span aria-hidden="true">{companion.icon}</span>}
                {name}
                <button
                  type="button"
                  className="rounded-full px-1.5 text-muted hover:text-text"
                  aria-label={`Remover ${name}`}
                  onClick={() => {
                    onRemoveName(name);
                  }}
                >
                  ×
                </button>
              </li>
            );
          })}
          {selectedFriends.map(({ userId, friend }) => {
            const status = statusOf(userId);
            const label = friend?.displayName ?? 'Amigo';
            return (
              <li
                key={`f-${userId}`}
                className="flex items-center gap-1 rounded-full border border-accent/60 py-0.5 pl-3 pr-1 text-sm"
              >
                {label}
                <span className="text-xs text-muted">
                  no app{status ? ` · ${STATUS_LABELS[status]}` : ''}
                </span>
                <button
                  type="button"
                  className="rounded-full px-1.5 text-muted hover:text-text"
                  aria-label={`Remover ${label}`}
                  onClick={() => {
                    onRemoveFriend(userId);
                  }}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex gap-2">
        <Input
          id={`${id}-participante`}
          maxLength={80}
          autoComplete="off"
          value={query}
          placeholder="Buscar ou criar companheiro"
          aria-invalid={error ? true : undefined}
          aria-describedby={
            error ? `${id}-participante-dica ${id}-participante-erro` : `${id}-participante-dica`
          }
          onChange={(event) => {
            onQuery(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              onAddName();
            }
          }}
        />
        <Button variant="secondary" onClick={onAddName}>
          Adicionar
        </Button>
      </div>
      {error && (
        <p id={`${id}-participante-erro`} className="text-sm text-danger">
          {error}
        </p>
      )}
      {(suggestions.length > 0 || (typed !== '' && !exists)) && (
        <ul aria-label="Companheiros" className="flex flex-col gap-1">
          {suggestions.map((entry) =>
            entry.type === 'companion' ? (
              <li key={`c-${entry.item.id}`}>
                <button
                  type="button"
                  aria-label={`Adicionar ${entry.item.name}`}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm hover:bg-surface-raised"
                  onClick={() => {
                    onAddCompanion(entry.item);
                  }}
                >
                  <CompanionBadge companion={entry.item} className="size-6 text-xs" />
                  <span>{companionLabel(entry.item)}</span>
                  {entry.item.linkedUserId && <span className="text-xs text-muted">no app</span>}
                </button>
              </li>
            ) : (
              <li key={`a-${entry.item.userId}`}>
                <button
                  type="button"
                  aria-label={`Adicionar ${entry.item.displayName}`}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm hover:bg-surface-raised"
                  onClick={() => {
                    onAddFriend(entry.item);
                  }}
                >
                  <span>
                    {entry.item.displayName}{' '}
                    <span className="text-muted">@{entry.item.username}</span>
                  </span>
                  <span className="text-xs text-muted">no app</span>
                </button>
              </li>
            ),
          )}
          {typed !== '' && !exists && (
            <li>
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm text-accent hover:bg-surface-raised"
                onClick={onAddName}
              >
                + Novo companheiro “{typed}”
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
