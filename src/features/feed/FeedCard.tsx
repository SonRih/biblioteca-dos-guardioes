import { useState } from 'react';
import { Link } from 'react-router';

import { COMMENT_MAX, type FeedItem } from '../../domain/feed/types';
import { formatInstantDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { Textarea } from '../../shared/ui/Textarea';
import { Avatar } from '../account/components/Avatar';
import { TrophyBadge } from '../progress/TrophyBadge';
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

const TYPE_LABELS: Record<FeedItem['type'], string> = {
  COMPLETION: 'Zerou',
  REPLAY_COMPLETION: 'Zerou de novo',
  PLATFORM_ACHIEVEMENT: 'Medalha',
  LEVEL_UP: 'Subiu de nível',
  GAME_ACHIEVEMENTS_DAILY: 'Conquistas',
  GAME_STARTED: 'Começou',
  GAME_ADDED: 'Na biblioteca',
  MOMENT: 'Momento',
  CAPTURE: 'Captura',
};

/** Medalha do feed → desenho da insígnia ("Guardião da biblioteca" → guardiao). */
const medalIcon = (name: string | null) =>
  (name ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(' ')[0] ?? 'guardiao';

/** O "herói" visual do card: capa do jogo, insígnia da medalha ou o número do nível. */
function Visual({ item }: { item: FeedItem }) {
  if (item.game) {
    return (
      <CoverImage
        title={item.game.title}
        url={item.game.coverUrl}
        className="w-20 shrink-0 shadow-xl ring-1 ring-white/10 sm:w-24"
      />
    );
  }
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

/**
 * Card do feed (doc 16; mais rico em 23/12): a arte do jogo ao fundo, a capa ou a insígnia em
 * destaque, o que aconteceu, contexto e data; reação e comentários.
 */
export function FeedCard({ item }: { item: FeedItem }) {
  const actions = useFeedActions();
  const [open, setOpen] = useState(false);
  const cover = item.game;
  // Só o jogo que o próprio usuário tem abre a página dele; o de outra pessoa não é seu para abrir.
  const library = useMyLibrary();
  const mine = cover ? library.data?.find((entry) => entry.gameId === cover.id) : undefined;
  const art = mine?.bannerUrl ?? cover?.coverUrl ?? null;

  return (
    <article
      aria-label={`${item.author.displayName} ${describeActivity(item)}`}
      className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface"
    >
      {art && (
        <img
          src={art}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-x-0 top-0 h-36 w-full object-cover opacity-30 blur-[2px] [mask-image:linear-gradient(180deg,black,transparent)]"
        />
      )}
      <div className="relative flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-center gap-2">
          <Avatar displayName={item.author.displayName} path={item.author.avatarPath} />
          <p className="min-w-0 flex-1 truncate text-sm">
            <Link to={`/u/${item.author.username}`} className="font-medium hover:text-accent">
              {item.author.displayName}
            </Link>
            <span className="text-muted"> · {formatInstantDate(item.occurredAt)}</span>
          </p>
          <span className="shrink-0 rounded-full border border-accent/40 bg-background/60 px-2 py-0.5 text-xs text-accent">
            {TYPE_LABELS[item.type]}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <Visual item={item} />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <p className="font-display text-lg leading-snug first-letter:uppercase">
              {describeActivity(item)}
            </p>
            <Context item={item} />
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
        <div className="mt-auto flex items-center gap-2 border-t border-border pt-3">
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
      </div>
    </article>
  );
}
