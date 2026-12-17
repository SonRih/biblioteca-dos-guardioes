import { useState } from 'react';
import { Link } from 'react-router';

import { COMMENT_MAX, type FeedItem } from '../../domain/feed/types';
import { formatInstantDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { Textarea } from '../../shared/ui/Textarea';
import { Avatar } from '../account/components/Avatar';
import { COMPLETION_KIND_LABELS, PLAY_MODE_LABELS } from '../journey/labels';
import { describeActivity, TIER_LABELS } from './describe';
import { useMyLibrary } from '../library/use-library';
import { useActivityComments, useFeedActions } from './use-feed';

function Context({ item }: { item: FeedItem }) {
  const chips = [
    item.platformName,
    item.mode ? PLAY_MODE_LABELS[item.mode] : null,
    item.kind && item.kind !== 'MAIN' ? COMPLETION_KIND_LABELS[item.kind] : null,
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

/** Card do feed (doc 16): capa, o que aconteceu, contexto e data; reação e comentários. */
export function FeedCard({ item }: { item: FeedItem }) {
  const actions = useFeedActions();
  const [open, setOpen] = useState(false);
  const cover = item.game;
  // Só o jogo que o próprio usuário tem abre a página dele; o de outra pessoa não é seu para abrir.
  const library = useMyLibrary();
  const mine = cover ? library.data?.find((entry) => entry.gameId === cover.id) : undefined;

  return (
    <article
      aria-label={`${item.author.displayName} ${describeActivity(item)}`}
      className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4"
    >
      <div className="flex gap-4">
        {cover && (
          <CoverImage
            title={cover.title}
            url={cover.coverUrl}
            className="h-24 w-[4.5rem] shrink-0 rounded-md"
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex items-center gap-2">
            <Avatar displayName={item.author.displayName} path={item.author.avatarPath} />
            <p className="min-w-0 text-sm">
              <Link to={`/u/${item.author.username}`} className="font-medium hover:text-accent">
                {item.author.displayName}
              </Link>{' '}
              <span>{describeActivity(item)}</span>
            </p>
          </div>
          <Context item={item} />
          <p className="text-xs text-muted">{formatInstantDate(item.occurredAt)}</p>
          {mine && (
            <Link
              to={`/biblioteca/jogo/${mine.userGameId}`}
              className="w-fit text-xs text-accent hover:underline"
            >
              Abrir {mine.title} na minha biblioteca
            </Link>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant={item.iReacted ? 'primary' : 'secondary'}
          aria-pressed={item.iReacted}
          aria-label={item.iReacted ? 'Descurtir' : 'Curtir'}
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
      {open && <Comments activityId={item.activityId} />}
    </article>
  );
}
