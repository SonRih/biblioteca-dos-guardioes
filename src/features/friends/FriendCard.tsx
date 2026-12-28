import { Link } from 'react-router';

import { partnershipLevel } from '../../domain/companions/partnership';
import type { Companion } from '../../domain/companions/types';
import type { Friend, FriendOverview } from '../../domain/social/types';
import { cn } from '../../shared/cn';
import { formatInstantDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { Avatar } from '../account/components/Avatar';

const LINK =
  'inline-flex h-10 items-center rounded-lg border border-border-strong bg-surface-raised px-4 text-sm font-medium hover:border-accent/70';

/**
 * Um amigo (ADR-114): o jogo de agora, a última atividade que ele deixa ver e a parceria de vocês no
 * Salão. Não diz se a pessoa está conectada, porque o app não sabe.
 */
export function FriendCard({
  friend,
  overview,
  hero,
  onRemove,
  onBlock,
}: {
  friend: Friend;
  overview: FriendOverview | undefined;
  /** O herói do Salão ligado a esta conta, se houver. */
  hero: Companion | undefined;
  onRemove: () => void;
  onBlock: () => void;
}) {
  const game = overview?.game;
  const tier = partnershipLevel(hero?.gamesCount ?? 0).tier;
  const art = game?.bannerUrl ?? game?.coverUrl;
  return (
    <li className="flex">
      <article
        aria-label={friend.displayName}
        className="flex w-full flex-col overflow-hidden rounded-2xl border border-border bg-surface"
      >
        <div className={cn('relative isolate flex items-end gap-3 p-4', art && 'min-h-32')}>
          {art && (
            <img
              src={art}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              className="absolute inset-0 -z-10 size-full object-cover"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-gradient-to-t from-surface via-surface/75 to-surface/20"
          />
          <Avatar displayName={friend.displayName} path={friend.avatarPath} size="md" />
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-display text-xl">
              <Link to={`/u/${friend.username}`} className="hover:text-accent">
                {friend.displayName}
              </Link>
            </h3>
            <p className="truncate text-sm text-text/80">@{friend.username}</p>
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-4 p-4 pt-2">
          {game && (
            <div className="flex items-center gap-3">
              <CoverImage title={game.title} url={game.coverUrl} className="w-11 shrink-0" />
              <p className="min-w-0">
                <span className="block text-sm text-success">Jogando</span>
                <span className="line-clamp-2 leading-snug font-medium">{game.title}</span>
              </p>
            </div>
          )}
          {hero && hero.gamesCount > 0 && (
            <div className="flex flex-col gap-1">
              <p>
                {hero.gamesCount === 1
                  ? '1 jogo zerado com você'
                  : `${String(hero.gamesCount)} jogos zerados com você`}
              </p>
              {tier && <p className="text-sm font-medium text-accent">{tier.label}</p>}
            </div>
          )}
          <p className="text-sm text-muted">
            {overview?.lastActivityAt
              ? `Última atividade em ${formatInstantDate(overview.lastActivityAt)}. `
              : ''}
            Amigos desde {formatInstantDate(friend.since)}.
          </p>
          <div className="mt-auto flex flex-wrap gap-2">
            <Link to={`/u/${friend.username}`} className={LINK}>
              Ver perfil
            </Link>
            {hero && (
              <Link to={`/companheiros/${hero.id}`} className={LINK}>
                Ver no Salão
              </Link>
            )}
          </div>
          <div className="-mx-2 -mb-2 flex flex-wrap border-t border-border pt-2">
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Desfazer amizade com ${friend.displayName}`}
              onClick={onRemove}
            >
              Remover
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Bloquear ${friend.displayName}`}
              onClick={onBlock}
            >
              Bloquear
            </Button>
          </div>
        </div>
      </article>
    </li>
  );
}
