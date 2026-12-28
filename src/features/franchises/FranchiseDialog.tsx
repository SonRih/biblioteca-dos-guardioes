import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { resolveExternalGame } from '../../application/catalog/external-game';
import type { ExternalCandidate } from '../../domain/catalog/types';
import { itemRating, type LibraryItem } from '../../domain/library/library';
import { formatRatingOutOf } from '../../domain/library/rating';
import {
  filterFranchiseGames,
  franchiseProgress,
  gamesFromMembers,
  type Franchise,
  type FranchiseFilter,
  type FranchiseGame,
} from '../../domain/stats/franchises';
import { formValuesOf, wishlistFormSchema } from '../../domain/wishlist/wishlist';
import { cn } from '../../shared/cn';
import { formatDuration, formatPartialDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { Dialog } from '../../shared/ui/Dialog';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useCurrentUserId } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';
import { AddExternalGame } from '../library/AddGamePage';
import { IgdbAttribution } from '../library/components/ExternalResults';
import { GamePicker } from '../library/components/GamePicker';
import { STATUS_LABELS } from '../library/labels';
import { useMyLibrary } from '../library/use-library';
import { useAddToWishlist } from '../wishlist/use-wishlist';
import { useFranchiseEdits, useFranchiseGames } from './use-franchises';

const FILTERS: { value: FranchiseFilter; label: string }[] = [
  { value: 'TODOS', label: 'Todos' },
  { value: 'TENHO', label: 'Tenho' },
  { value: 'FALTAM', label: 'Não tenho' },
  { value: 'ZERADOS', label: 'Zerados' },
];

const refOf = (game: FranchiseGame) => ({ igdbGameId: game.igdb_game_id, gameId: game.game_id });
const keyOf = (game: FranchiseGame) => game.igdb_game_id ?? game.user_game_id ?? game.title;

function statusOf(game: FranchiseGame): { text: string; tone: string } {
  if (game.completed) return { text: 'Zerado', tone: 'text-success' };
  if (!game.user_game_id) {
    return game.wished
      ? { text: 'Não tenho, na wishlist', tone: 'text-gold' }
      : { text: 'Não tenho', tone: 'text-text/70' };
  }
  const text =
    game.status && game.status in STATUS_LABELS
      ? STATUS_LABELS[game.status as keyof typeof STATUS_LABELS]
      : 'Na biblioteca';
  return { text, tone: game.status === 'PLAYING' ? 'text-accent' : 'text-text' };
}

/** O IGDB usa o fim do período quando só sabe o ano ou o trimestre: aí vale só o ano. */
function releaseText(game: FranchiseGame): string | null {
  if (!game.released_on) return game.release_year ? String(game.release_year) : null;
  const vague = /-(?:12-31|09-30|06-30|03-31|01-01)$/.test(game.released_on);
  return formatPartialDate({
    date: vague ? `${game.released_on.slice(0, 4)}-01-01` : game.released_on,
    precision: vague ? 'YEAR' : 'DAY',
  });
}

/** Mesma forma do cartão da Biblioteca; o que a pessoa não tem fica apagado e diz isso. */
function GameTile({ game, onOpen }: { game: FranchiseGame; onOpen: () => void }) {
  const status = statusOf(game);
  return (
    <button
      type="button"
      data-jogo={keyOf(game)}
      onClick={onOpen}
      className="group relative isolate block w-full overflow-hidden rounded-tl-[20px] rounded-tr-[4px] rounded-br-[20px] rounded-bl-[4px] bg-surface-raised text-left transition-[transform,box-shadow] duration-200 hover:shadow-[0_12px_32px_-12px_rgb(240_166_58/0.55)] motion-safe:hover:-translate-y-1"
    >
      <CoverImage
        bare
        title={game.title}
        url={game.cover_url}
        className={cn(
          !game.user_game_id &&
            'opacity-60 saturate-50 transition-[opacity,filter] group-hover:opacity-100 group-hover:saturate-100 group-focus-visible:opacity-100',
        )}
      />
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-b from-transparent via-background/80 to-background"
      />
      <span className="absolute inset-x-3 bottom-3 flex flex-col gap-0.5">
        <span className="line-clamp-2 font-semibold leading-snug">{game.title}</span>
        <span className="text-sm text-muted">{game.release_year ?? 'Sem data'}</span>
        <span className={cn('text-sm font-medium', status.tone)}>{status.text}</span>
      </span>
    </button>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function GameDetails({
  game,
  item,
  onAdd,
  onRemove,
}: {
  game: FranchiseGame;
  item: LibraryItem | undefined;
  onAdd: () => void;
  onRemove: () => void;
}) {
  const { catalog } = useDependencies();
  const wish = useAddToWishlist();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    const dialog = heading.current?.closest('[role="dialog"]');
    if (dialog) dialog.scrollTop = 0;
  }, [game]);
  const owned = game.user_game_id !== null;
  const wished = game.wished || wish.isSuccess;
  const status = statusOf(game);
  const rating = item ? itemRating(item) : null;
  const released = releaseText(game);
  const facts: [string, string | null][] = [
    ['Lançamento', released],
    ['Gêneros', game.genres.join(', ')],
    ['Plataformas', game.platforms.join(', ')],
    ['Desenvolvedora', game.developers.join(', ')],
    ['Publicadora', game.publishers.join(', ')],
  ];
  return (
    <article aria-labelledby="titulo-jogo-franquia" className="flex flex-col gap-6">
      <div className="relative isolate overflow-hidden rounded-xl bg-surface-raised">
        {game.banner_url && (
          <img
            src={game.banner_url}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute inset-0 -z-10 size-full object-cover"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-surface via-surface/70 to-surface/10"
        />
        <div className="flex flex-col gap-5 p-5 pt-14 sm:flex-row sm:items-end sm:pt-32">
          <CoverImage
            title={game.title}
            url={game.cover_url}
            className="w-32 shrink-0 sm:w-44"
            eager
          />
          <div className="flex min-w-0 flex-col items-start gap-3">
            <span
              className={cn(
                'rounded-full px-3 py-1 text-sm font-semibold',
                owned ? 'bg-background/85' : 'bg-text text-background',
                owned && status.tone,
              )}
            >
              {owned ? `Na sua biblioteca: ${status.text}` : 'Você não tem este jogo'}
            </span>
            <h3
              id="titulo-jogo-franquia"
              ref={heading}
              tabIndex={-1}
              className="font-display text-2xl text-balance outline-none sm:text-4xl"
            >
              {game.title}
            </h3>
            {game.own_title && game.own_title !== game.title && (
              <p className="text-sm text-text/80">Você tem a edição {game.own_title}.</p>
            )}
            <div className="flex flex-wrap gap-2">
              {owned ? (
                <Link
                  to={`/biblioteca/jogo/${game.user_game_id ?? ''}`}
                  className="inline-flex h-11 items-center rounded-lg bg-accent px-5 font-semibold text-on-accent hover:bg-accent-strong"
                >
                  Abrir na biblioteca
                </Link>
              ) : (
                <>
                  <Button onClick={onAdd}>Adicionar à biblioteca</Button>
                  <Button
                    variant="secondary"
                    disabled={wished}
                    loading={wish.isPending}
                    onClick={() => {
                      wish.mutate({
                        title: game.title,
                        input: wishlistFormSchema.parse(formValuesOf()),
                        gameId: async () =>
                          (
                            await resolveExternalGame(catalog, {
                              source: 'IGDB',
                              externalId: game.igdb_game_id ?? '',
                            })
                          ).gameId,
                      });
                    }}
                  >
                    {wished ? 'Está na wishlist' : 'Pôr na wishlist'}
                  </Button>
                </>
              )}
              <Button variant="ghost" onClick={onRemove}>
                Tirar desta franquia
              </Button>
            </div>
            {wish.isError && (
              <p role="alert" className="text-sm text-danger">
                Não consegui pôr na wishlist. Tente de novo em instantes.
              </p>
            )}
          </div>
        </div>
      </div>
      <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        {item && (
          <>
            <Fact label="Sua nota">{rating === null ? 'Sem nota' : formatRatingOutOf(rating)}</Fact>
            <Fact label="Seu tempo">
              {item.playtimeSeconds > 0 ? formatDuration(item.playtimeSeconds) : 'Sem registro'}
            </Fact>
            <Fact label="Vezes que zerou">{item.completionCount}</Fact>
          </>
        )}
        {facts.map(
          ([label, value]) =>
            value && (
              <Fact key={label} label={label}>
                {value}
              </Fact>
            ),
        )}
      </dl>
      {game.summary && (
        <div className="flex max-w-3xl flex-col gap-1">
          <h4 className="text-sm text-muted">Sinopse do IGDB, em inglês</h4>
          <p lang="en" className="whitespace-pre-line leading-relaxed">
            {game.summary}
          </p>
        </div>
      )}
    </article>
  );
}

const candidateOf = (game: FranchiseGame): ExternalCandidate => ({
  source: 'IGDB',
  externalId: game.igdb_game_id ?? '',
  title: game.title,
  firstRelease: {
    date: game.release_year ? `${String(game.release_year)}-01-01` : null,
    precision: game.release_year ? 'YEAR' : 'UNKNOWN',
  },
  coverUrl: game.cover_url,
  kind: 'MAIN',
  editionTitle: null,
  parent: null,
  platforms: game.platforms,
  genres: game.genres,
  trackingHint: null,
  catalogGameId: null,
  userGameId: null,
});

/**
 * A janela de uma franquia (ADR-110): os jogos em cartões, como na Biblioteca, e os detalhes de cada um,
 * tenha a pessoa o jogo ou não.
 */
export function FranchiseDialog({
  franchise,
  onClose,
  onAdded,
}: {
  franchise: Franchise;
  onClose: () => void;
  /** O jogo novo ainda precisa entrar na franquia (busca no IGDB). */
  onAdded: () => void;
}) {
  const games = useFranchiseGames(franchise.id);
  const library = useMyLibrary();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const every = games.data ?? (games.isError ? gamesFromMembers(franchise) : []);
  const all = every.filter((item) => !item.hidden);
  const hidden = every.filter((item) => item.hidden);
  const { setGame, reset } = useFranchiseEdits(franchise.id);
  const [picking, setPicking] = useState(false);
  const [filter, setFilter] = useState<FranchiseFilter>('TODOS');
  const [chosen, setChosen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  // Os mesmos números do cartão, já com os ajustes feitos aqui.
  const progress = franchiseProgress(all.length > 0 ? { members: all } : franchise);
  const grid = useRef<HTMLUListElement>(null);
  const list = filterFranchiseGames(all, filter);
  const index = list.findIndex((game) => keyOf(game) === chosen);
  const game = all.find((item) => keyOf(item) === chosen) ?? null;
  const step = (by: number) => list[index + by];

  const back = () => {
    const last = chosen;
    setChosen(null);
    // O foco volta para o cartão de onde a pessoa saiu.
    window.requestAnimationFrame(() => {
      grid.current?.querySelector<HTMLElement>(`[data-jogo="${CSS.escape(last ?? '')}"]`)?.focus();
    });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={franchise.name}
      description={`${String(progress.total)} ${progress.total === 1 ? 'jogo lançado' : 'jogos lançados'}. Você tem ${String(progress.owned)} e zerou ${String(progress.completed)}.`}
      className="max-w-6xl"
    >
      {picking ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted">
              Vale só para você. O jogo entra na conta de {franchise.name}.
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setPicking(false);
              }}
            >
              Voltar aos jogos
            </Button>
          </div>
          <GamePicker
            actionLabel="Pôr na franquia"
            onPick={async ({ gameId, title }) => {
              await setGame.mutateAsync({
                game: { igdbGameId: null, gameId },
                title,
                inside: true,
              });
              setPicking(false);
            }}
          />
        </div>
      ) : game && adding ? (
        <AddExternalGame
          candidate={candidateOf(game)}
          onCancel={() => {
            setAdding(false);
          }}
          onDone={() => {
            setAdding(false);
            void queryClient.invalidateQueries({ queryKey: ['franchises', userId] });
            onAdded();
          }}
        />
      ) : game ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button variant="ghost" size="sm" onClick={back}>
              Todos os jogos
            </Button>
            <div className="flex gap-2">
              {(
                [
                  ['Anterior', step(-1)],
                  ['Próximo', index < 0 ? undefined : step(1)],
                ] as const
              ).map(([label, target]) => (
                <Button
                  key={label}
                  variant="secondary"
                  size="sm"
                  disabled={!target}
                  onClick={() => {
                    if (target) setChosen(keyOf(target));
                  }}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>
          <GameDetails
            key={keyOf(game)}
            game={game}
            item={library.data?.find((item) => item.userGameId === game.user_game_id)}
            onAdd={() => {
              setAdding(true);
            }}
            onRemove={() => {
              setGame.mutate({ game: refOf(game), title: game.title, inside: false });
              setChosen(null);
            }}
          />
          <IgdbAttribution />
        </div>
      ) : games.isPending ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <div className="flex flex-col gap-5">
          {games.isError && (
            <p role="status" className="text-sm text-muted">
              Os detalhes dos jogos não carregaram agora. Esta é a lista básica.
            </p>
          )}
          <div role="group" aria-label="Mostrar" className="flex flex-wrap gap-2">
            {FILTERS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => {
                  setFilter(value);
                }}
                className={cn(
                  'h-10 rounded-full border px-4 text-sm font-medium',
                  filter === value
                    ? 'border-accent bg-accent/15 text-accent'
                    : 'border-border-strong text-muted hover:text-text',
                )}
              >
                {label} {filterFranchiseGames(all, value).length}
              </button>
            ))}
          </div>
          {list.length === 0 ? (
            <p className="py-10 text-center text-muted">Nenhum jogo aqui.</p>
          ) : (
            <ul
              ref={grid}
              className="grid grid-cols-2 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))]"
            >
              {list.map((item) => (
                <li key={keyOf(item)}>
                  <GameTile
                    game={item}
                    onOpen={() => {
                      setChosen(keyOf(item));
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
          {!games.isError && (
            <section
              aria-label="Ajustar a franquia"
              className="flex flex-col gap-4 border-t border-border pt-5"
            >
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setPicking(true);
                  }}
                >
                  Adicionar um jogo
                </Button>
                {every.some((item) => item.hidden || item.added) && (
                  <Button
                    variant="ghost"
                    loading={reset.isPending}
                    onClick={() => {
                      reset.mutate();
                    }}
                  >
                    Voltar ao automático
                  </Button>
                )}
                <p className="text-sm text-muted">
                  Para tirar um jogo, abra o cartão dele. Só muda para você.
                </p>
              </div>
              {hidden.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h3 className="font-medium">Fora da franquia</h3>
                  <ul className="flex flex-wrap gap-2">
                    {hidden.map((item) => (
                      <li
                        key={keyOf(item)}
                        className="flex items-center gap-2 rounded-lg border border-border py-1 pr-1 pl-3"
                      >
                        <span>{item.title}</span>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Devolver ${item.title}`}
                          onClick={() => {
                            setGame.mutate({ game: refOf(item), title: item.title, inside: true });
                          }}
                        >
                          Devolver
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
          <IgdbAttribution />
        </div>
      )}
    </Dialog>
  );
}
