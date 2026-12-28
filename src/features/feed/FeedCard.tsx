import { useState } from 'react';
import { Link } from 'react-router';

import { COMMENT_MAX, type FeedItem } from '../../domain/feed/types';
import { formatRating } from '../../domain/library/rating';
import { cn } from '../../shared/cn';
import { formatDuration, formatInstantDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { Dialog } from '../../shared/ui/Dialog';
import { Textarea } from '../../shared/ui/Textarea';
import { useCurrentUserId } from '../account/account-queries';
import { Avatar } from '../account/components/Avatar';
import { TrophyBadge } from '../progress/TrophyBadge';
import { COMPLETION_KIND_LABELS, PLAY_MODE_LABELS } from '../journey/labels';
import { describeActivity, TIER_LABELS } from './describe';
import { useMyLibrary } from '../library/use-library';
import { useActivityComments, useFeedActions } from './use-feed';

const clock = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const formatTime = (iso: string) => clock.format(new Date(iso));

function Context({ item }: { item: FeedItem }) {
  const chips = [
    item.platformName,
    item.mode ? PLAY_MODE_LABELS[item.mode] : null,
    item.kind && item.kind !== 'MAIN' ? COMPLETION_KIND_LABELS[item.kind] : null,
    item.durationSeconds ? formatDuration(item.durationSeconds) : null,
    item.tier ? `Tier ${TIER_LABELS[item.tier]}` : null,
    item.level ? `Nível ${String(item.level)}` : null,
  ].filter((chip): chip is string => Boolean(chip));
  if (chips.length === 0) {
    return null;
  }
  return (
    <ul aria-label="Contexto" className="flex flex-wrap gap-1.5">
      {chips.map((chip) => (
        <li key={chip} className="rounded-full border border-border px-2 py-0.5 text-xs text-muted">
          {chip}
        </li>
      ))}
    </ul>
  );
}

function Comments({ activityId }: { activityId: string }) {
  const comments = useActivityComments(activityId, true);
  const actions = useFeedActions();
  const [body, setBody] = useState('');

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-3">
      {comments.isPending ? (
        <p className="text-sm text-muted">Carregando comentários…</p>
      ) : comments.isError ? (
        <p className="text-sm text-muted">Não foi possível carregar os comentários.</p>
      ) : (
        <ul aria-label="Comentários" className="flex flex-col gap-3">
          {comments.data.map((comment) => (
            <li key={comment.commentId} className="flex items-start gap-2 text-sm">
              <Avatar displayName={comment.author.displayName} path={comment.author.avatarPath} />
              <div className="min-w-0 flex-1">
                <p className="text-muted">
                  <Link to={`/u/${comment.author.username}`} className="font-medium text-text">
                    {comment.author.displayName}
                  </Link>{' '}
                  · {formatInstantDate(comment.createdAt)}
                </p>
                <p className="whitespace-pre-line break-words">{comment.body}</p>
              </div>
              {comment.canDelete && (
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Apagar comentário de ${comment.author.displayName}`}
                  onClick={() => {
                    actions.deleteComment.mutate(comment.commentId);
                  }}
                >
                  Apagar
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const text = body.trim();
          if (!text) return;
          actions.addComment.mutate(
            { activityId, body: text },
            {
              onSuccess: () => {
                setBody('');
              },
            },
          );
        }}
      >
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">Comentar</span>
          <Textarea
            className="min-h-16"
            maxLength={COMMENT_MAX}
            value={body}
            onChange={(event) => {
              setBody(event.target.value);
            }}
          />
        </label>
        <Button
          type="submit"
          size="sm"
          className="self-end"
          loading={actions.addComment.isPending}
          disabled={!body.trim()}
        >
          Comentar
        </Button>
      </form>
    </div>
  );
}

/** Medalha do feed → desenho da insígnia ("Guardião da biblioteca" → guardiao). */
const medalIcon = (name: string | null) =>
  (name ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(' ')[0] ?? 'guardiao';

/** Insígnia da medalha ou o número do nível. */
function Badge({ item }: { item: FeedItem }) {
  if (item.type === 'PLATFORM_ACHIEVEMENT') {
    return <TrophyBadge icon={medalIcon(item.achievementName)} tier={item.tier} size={72} />;
  }
  if (item.type === 'LEVEL_UP' && item.level !== null) {
    return (
      <span
        aria-hidden="true"
        className="grid size-20 shrink-0 place-items-center rounded-2xl border border-accent/50 bg-accent/10 font-display text-3xl text-accent"
      >
        {item.level}
      </span>
    );
  }
  return null;
}

/** Faixa do jogo: a arte dele atrás, capa, nome e contexto. Conclusão ganha a faixa alta e a nota. */
function GameBanner({
  item,
  art,
  href,
}: {
  item: FeedItem;
  art: string | null;
  href: string | null;
}) {
  const game = item.game;
  if (!game) return null;
  const done = item.type === 'COMPLETION' || item.type === 'REPLAY_COMPLETION';
  return (
    <div
      className={cn(
        'relative isolate flex items-end gap-4 overflow-hidden rounded-lg bg-surface-raised p-4',
        done && 'pt-16 sm:pt-28',
      )}
    >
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
        className={cn(
          'absolute inset-0 -z-10',
          done
            ? 'bg-gradient-to-t from-background via-background/70 to-background/5'
            : 'bg-gradient-to-r from-background/95 via-background/80 to-background/40',
        )}
      />
      <CoverImage
        title={game.title}
        url={game.coverUrl}
        className={cn('shrink-0 shadow-xl', done ? 'w-20 sm:w-28' : 'w-14')}
      />
      <div className={cn('flex min-w-0 flex-1 flex-col gap-2', !done && 'self-center')}>
        <p
          className={cn(
            'font-display leading-snug text-balance',
            done ? 'text-xl sm:text-2xl' : 'text-lg',
          )}
        >
          {game.title}
        </p>
        <Context item={item} />
        {item.achievementNames && item.achievementNames.length > 0 && (
          <p className="text-sm text-text/85">
            {item.achievementNames.join(', ')}
            {(item.achievementCount ?? 0) > item.achievementNames.length &&
              ` e mais ${String((item.achievementCount ?? 0) - item.achievementNames.length)}`}
          </p>
        )}
        {href && (
          <Link to={href} className="w-fit text-sm text-accent hover:underline">
            Abrir <span className="sr-only">{game.title}</span> na minha biblioteca
          </Link>
        )}
      </div>
      {item.rating != null && (
        <p className="shrink-0 rounded-md bg-background/85 px-3 py-2 text-center">
          <span className="block font-display text-2xl text-accent">
            {formatRating(item.rating)}
          </span>
          <span className="text-xs text-muted">nota</span>
        </p>
      )}
    </div>
  );
}

/**
 * Card da Comunidade (ADR-111, doc 10): quem fez e o quê numa linha, o conteúdo grande embaixo
 * (texto, imagem ou faixa do jogo), curtidas e o último comentário já à vista.
 */
export function FeedCard({ item }: { item: FeedItem }) {
  const actions = useFeedActions();
  const userId = useCurrentUserId();
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const cover = item.game;
  // Só o jogo que o próprio usuário tem abre a página dele; o de outra pessoa não é seu para abrir.
  const library = useMyLibrary();
  const mine = cover ? library.data?.find((entry) => entry.gameId === cover.id) : undefined;
  const postId = item.author.userId === userId ? item.postId : null;

  return (
    <article
      aria-label={`${item.author.displayName} ${describeActivity(item)}`}
      className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <Avatar displayName={item.author.displayName} path={item.author.avatarPath} />
        <div className="min-w-0 flex-1">
          <p>
            <Link to={`/u/${item.author.username}`} className="font-semibold hover:text-accent">
              {item.author.displayName}
            </Link>{' '}
            <span className="text-text/85">{describeActivity(item)}</span>
          </p>
          <p className="text-sm text-muted">
            <time dateTime={item.occurredAt}>{formatTime(item.occurredAt)}</time>
            {item.friendsSee === false && (
              <span>
                {item.type === 'POST'
                  ? '. Seus amigos veem só o texto: este jogo é privado.'
                  : '. Só você vê, pela privacidade do item.'}
              </span>
            )}
          </p>
        </div>
        {postId && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setDeleting(true);
            }}
          >
            Apagar
          </Button>
        )}
      </div>
      {item.body && (
        <p
          className={cn(
            'max-w-[70ch] whitespace-pre-line break-words',
            item.type === 'POST' && 'text-lg leading-relaxed',
          )}
        >
          {item.body}
        </p>
      )}
      {item.image && (
        <button
          type="button"
          aria-label={`Ampliar imagem${cover ? ` de ${cover.title}` : ''}`}
          onClick={() => {
            setZoom(true);
          }}
          className="block w-full overflow-hidden rounded-lg bg-black"
        >
          <img
            src={item.image.url}
            alt={item.image.caption ?? ''}
            loading="lazy"
            decoding="async"
            className="aspect-video w-full object-cover"
          />
        </button>
      )}
      {cover ? (
        <GameBanner
          item={item}
          art={cover.bannerUrl ?? mine?.bannerUrl ?? cover.coverUrl}
          href={mine ? `/biblioteca/jogo/${mine.userGameId}` : null}
        />
      ) : (
        item.type !== 'POST' && (
          <div className="flex items-center gap-4">
            <Badge item={item} />
            <Context item={item} />
          </div>
        )
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={item.iReacted ? 'primary' : 'secondary'}
          aria-pressed={item.iReacted}
          onClick={() => {
            actions.react.mutate({ activityId: item.activityId, on: !item.iReacted });
          }}
        >
          {item.iReacted ? 'Curtiu' : 'Curtir'} · {item.reactionCount}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={open}
          onClick={() => {
            setOpen((value) => !value);
          }}
        >
          Comentários · {item.commentCount}
        </Button>
      </div>
      {open ? (
        <Comments activityId={item.activityId} />
      ) : (
        item.lastComment && (
          <div className="flex items-start gap-2 border-t border-border pt-3 text-sm">
            <Avatar
              displayName={item.lastComment.author.displayName}
              path={item.lastComment.author.avatarPath}
            />
            <p className="line-clamp-3 min-w-0 flex-1 break-words">
              <Link to={`/u/${item.lastComment.author.username}`} className="font-medium">
                {item.lastComment.author.displayName}
              </Link>{' '}
              <span className="text-text/85">{item.lastComment.body}</span>
            </p>
          </div>
        )
      )}
      {item.image && (
        <Dialog
          open={zoom}
          onClose={() => {
            setZoom(false);
          }}
          title={cover?.title ?? 'Imagem'}
          description={item.image.caption ?? `Enviada por ${item.author.displayName}`}
          className="max-w-6xl"
        >
          <img
            src={item.image.url}
            alt={item.image.caption ?? `Imagem de ${item.author.displayName}`}
            className="max-h-[72dvh] w-full rounded-lg bg-black object-contain"
          />
        </Dialog>
      )}
      {postId && (
        <Dialog
          open={deleting}
          onClose={() => {
            setDeleting(false);
          }}
          title="Apagar esta publicação?"
          description="As curtidas e os comentários dela saem junto. A captura continua no jogo."
        >
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setDeleting(false);
              }}
            >
              Cancelar
            </Button>
            <Button
              loading={actions.deletePost.isPending}
              onClick={() => {
                actions.deletePost.mutate(postId);
              }}
            >
              Apagar publicação
            </Button>
          </div>
        </Dialog>
      )}
    </article>
  );
}

/** Vários jogos adicionados pela mesma pessoa no dia: uma linha e as capas. */
export function AddedGamesCard({ items }: { items: [FeedItem, ...FeedItem[]] }) {
  const { author } = items[0];
  const text = `adicionou ${String(items.length)} jogos à biblioteca`;
  return (
    <article
      aria-label={`${author.displayName} ${text}`}
      className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 sm:p-5"
    >
      <div className="flex items-center gap-3">
        <Avatar displayName={author.displayName} path={author.avatarPath} />
        <p>
          <Link to={`/u/${author.username}`} className="font-semibold hover:text-accent">
            {author.displayName}
          </Link>{' '}
          <span className="text-text/85">{text}</span>
        </p>
      </div>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-3">
        {items.map((item) => (
          <li key={item.activityId}>
            <CoverImage title={item.game?.title ?? 'Jogo'} url={item.game?.coverUrl ?? null} />
          </li>
        ))}
      </ul>
    </article>
  );
}
