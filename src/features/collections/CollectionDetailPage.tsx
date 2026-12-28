import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import {
  moveItem,
  moveTo,
  type Collection,
  type WantedGame,
} from '../../domain/collections/collections';
import type { LibraryItem } from '../../domain/library/library';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { Dialog } from '../../shared/ui/Dialog';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Input } from '../../shared/ui/Input';
import { Select } from '../../shared/ui/Select';
import { Skeleton } from '../../shared/ui/Skeleton';
import { VisibilityPicker } from '../account/components/VisibilityPicker';
import { GamePicker } from '../library/components/GamePicker';
import { statusText } from '../library/labels';
import { useMyLibrary } from '../library/use-library';
import { CollectionCover, CollectionFormDialog } from './components';
import {
  useAddToCollection,
  useCollections,
  useRemoveFromCollection,
  useReorderCollection,
  useTrashCollection,
  useUpdateCollection,
  useWantedActions,
  useWantedGames,
} from './use-collections';

function AddGamesDialog({
  collection,
  items,
  open,
  onClose,
}: {
  collection: Collection;
  items: LibraryItem[];
  open: boolean;
  onClose: () => void;
}) {
  const add = useAddToCollection();
  const wanted = useWantedActions();
  const [anyGame, setAnyGame] = useState(false);
  const [query, setQuery] = useState('');
  const term = query.trim().toLocaleLowerCase('pt-BR');
  const candidates = items
    .filter((item) => !collection.userGameIds.includes(item.userGameId))
    .filter((item) => !term || item.title.toLocaleLowerCase('pt-BR').includes(term))
    .slice(0, 30);
  if (anyGame) {
    return (
      <Dialog
        open={open}
        onClose={onClose}
        title={`Adicionar a ${collection.name}`}
        description="Qualquer jogo, mesmo que você ainda não tenha."
        className="max-w-2xl"
      >
        <GamePicker
          actionLabel="Pôr na lista"
          onPick={({ gameId, userGameId }) =>
            userGameId
              ? add.mutateAsync({
                  collectionId: collection.id,
                  userGameId,
                  listName: collection.name,
                })
              : wanted.add.mutateAsync({
                  collectionId: collection.id,
                  gameId,
                  listName: collection.name,
                })
          }
        />
        <div className="mt-4 flex justify-between gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              setAnyGame(false);
            }}
          >
            Só da minha biblioteca
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Pronto
          </Button>
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog open={open} onClose={onClose} title={`Adicionar a ${collection.name}`}>
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span>Buscar na sua biblioteca</span>
          <Input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
          />
        </label>
        {candidates.length === 0 ? (
          <p className="text-sm text-muted">Nenhum jogo da biblioteca fora desta lista.</p>
        ) : (
          <ul className="flex max-h-80 flex-col gap-1 overflow-auto">
            {candidates.map((item) => (
              <li key={item.userGameId} className="flex items-center gap-3">
                <CoverImage title={item.title} url={item.coverUrl} className="w-8 shrink-0" />
                <span className="min-w-0 flex-1 truncate text-sm">{item.title}</span>
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label={`Adicionar ${item.title}`}
                  onClick={() => {
                    add.mutate({
                      collectionId: collection.id,
                      userGameId: item.userGameId,
                      listName: collection.name,
                    });
                  }}
                >
                  Adicionar
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap justify-between gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setAnyGame(true);
            }}
          >
            Procurar um jogo que não tenho
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Pronto
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/**
 * Jogos da lista na ordem manual: arrastar com o mouse ou usar os botões
 * "Subir"/"Descer" (teclado); a nova posição é anunciada.
 */
function OrderedGames({
  collection,
  byId,
}: {
  collection: Collection;
  byId: Map<string, LibraryItem>;
}) {
  const reorder = useReorderCollection();
  const remove = useRemoveFromCollection();
  const [dragging, setDragging] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const ids = collection.userGameIds;

  const commit = (next: string[], movedId: string) => {
    reorder.mutate({ collectionId: collection.id, userGameIds: next });
    const title = byId.get(movedId)?.title ?? 'Jogo';
    setAnnouncement(
      `${title} na posição ${String(next.indexOf(movedId) + 1)} de ${String(next.length)}.`,
    );
  };

  if (!ids.some((id) => byId.has(id))) {
    return <p className="text-muted">Nenhum jogo nesta lista ainda.</p>;
  }

  return (
    <>
      <ol aria-label={`Jogos de ${collection.name}`} className="flex flex-col gap-2">
        {ids.map((id, index) => {
          const item = byId.get(id);
          if (!item) {
            return null;
          }
          return (
            <li
              key={id}
              draggable
              onDragStart={() => {
                setDragging(index);
              }}
              onDragOver={(event) => {
                event.preventDefault();
              }}
              onDrop={() => {
                if (dragging !== null && dragging !== index) {
                  commit(moveTo(ids, dragging, index), ids[dragging] ?? id);
                }
                setDragging(null);
              }}
              onDragEnd={() => {
                setDragging(null);
              }}
              className={cn(
                'flex items-center gap-3 rounded-lg border border-border bg-surface p-2',
                dragging === index && 'opacity-50',
              )}
            >
              <span aria-hidden="true" className="cursor-grab select-none px-1 text-muted">
                ⋮⋮
              </span>
              <span className="w-6 text-right text-sm tabular-nums text-muted">{index + 1}</span>
              <CoverImage title={item.title} url={item.coverUrl} className="w-10 shrink-0" />
              <span className="min-w-0 flex-1">
                <Link to={`/biblioteca/jogo/${id}`} className="block truncate hover:text-accent">
                  {item.title}
                </Link>
                <span className="text-sm text-muted">{statusText(item)}</span>
              </span>
              <span className="flex shrink-0 gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Subir ${item.title}`}
                  disabled={index === 0}
                  onClick={() => {
                    commit(moveItem(ids, index, -1), id);
                  }}
                >
                  ↑
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Descer ${item.title}`}
                  disabled={index === ids.length - 1}
                  onClick={() => {
                    commit(moveItem(ids, index, 1), id);
                  }}
                >
                  ↓
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Tirar ${item.title} da lista`}
                  onClick={() => {
                    remove.mutate({
                      collectionId: collection.id,
                      userGameId: id,
                      listName: collection.name,
                    });
                  }}
                >
                  ✕
                </Button>
              </span>
            </li>
          );
        })}
      </ol>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </>
  );
}

/** Os jogos da lista que ainda não estão na biblioteca (ADR-113). */
function WantedGames({ games }: { games: WantedGame[] }) {
  const { remove } = useWantedActions();
  if (games.length === 0) return null;
  return (
    <section aria-labelledby="titulo-nao-tenho" className="flex flex-col gap-3">
      <h2 id="titulo-nao-tenho" className="font-display text-xl">
        Ainda não tenho
      </h2>
      <p className="text-sm text-muted">
        Quando você adicionar um deles à biblioteca, ele entra na ordem da lista. Só você vê estes.
      </p>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))]">
        {games.map((game) => (
          <li key={game.id} className="flex flex-col gap-2">
            <CoverImage title={game.title} url={game.coverUrl} className="opacity-70 saturate-50" />
            <div>
              <p className="font-medium leading-snug">{game.title}</p>
              {game.year && <p className="text-sm text-muted">{game.year}</p>}
            </div>
            <div className="mt-auto flex flex-wrap items-center gap-x-3 text-sm">
              <Link
                to={`/biblioteca/adicionar?q=${encodeURIComponent(game.title)}`}
                aria-label={`Adicionar ${game.title} à biblioteca`}
                className="py-2 text-accent hover:underline"
              >
                Adicionar
              </Link>
              <button
                type="button"
                aria-label={`Tirar ${game.title} da lista`}
                className="py-2 text-muted hover:text-text"
                onClick={() => {
                  remove.mutate({ id: game.id });
                }}
              >
                Tirar
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Quanto da lista já foi zerado, contando o que a pessoa ainda não tem. */
function CollectionProgress({ done, total }: { done: number; total: number }) {
  if (total === 0) return null;
  return (
    <div className="flex max-w-md flex-col gap-1.5">
      <p>
        Zerados: {done} de {total}
      </p>
      <div
        role="progressbar"
        aria-label="Progresso na lista"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="h-2 overflow-hidden rounded-full bg-surface-raised"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-accent to-gold"
          style={{ width: `${String((done / total) * 100)}%` }}
        />
      </div>
    </div>
  );
}

/** Detalhe da lista (Fase 7A): nome, descrição, visibilidade, capa e ordem manual. */
export function CollectionDetailPage() {
  const { collectionId = '' } = useParams();
  const navigate = useNavigate();
  const lists = useCollections();
  const library = useMyLibrary();
  const allWanted = useWantedGames();
  const update = useUpdateCollection();
  const trash = useTrashCollection();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);

  if (lists.isPending || library.isPending) {
    return (
      <div aria-busy="true" aria-label="Carregando a lista" className="flex flex-col gap-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40" />
      </div>
    );
  }
  const collection = lists.data?.find((item) => item.id === collectionId);
  if (!collection) {
    return (
      <EmptyState
        title="Lista não encontrada"
        description="Ela pode ter ido para a lixeira."
        action={<Link to="/colecoes">Ver suas listas</Link>}
      />
    );
  }
  const items = library.data ?? [];
  const byId = new Map(items.map((item) => [item.userGameId, item]));
  const inList = collection.userGameIds
    .map((id) => byId.get(id))
    .filter((item): item is LibraryItem => Boolean(item));

  const wanted = (allWanted.data ?? []).filter((game) => game.collectionId === collection.id);

  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm text-muted">
        <Link to="/colecoes" className="hover:text-text">
          Coleções
        </Link>{' '}
        / {collection.name}
      </p>
      <header className="flex flex-col gap-5 sm:flex-row">
        <CollectionCover
          collection={collection}
          coverOf={(id) => byId.get(id)?.coverUrl}
          className="w-36 shrink-0"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <h1 className="font-display text-3xl sm:text-4xl">{collection.name}</h1>
          {collection.description && <p className="text-muted">{collection.description}</p>}
          <CollectionProgress
            done={inList.filter((item) => item.completionCount > 0).length}
            total={inList.length + wanted.length}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                setAdding(true);
              }}
            >
              Adicionar jogos
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setEditing(true);
              }}
            >
              Nome e descrição
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                trash.mutate({ collectionId: collection.id, name: collection.name });
                void navigate('/colecoes');
              }}
            >
              Mandar para a lixeira
            </Button>
          </div>
        </div>
      </header>

      <section
        aria-label="Ajustes da lista"
        className="flex flex-col gap-4 rounded-xl border border-border p-4"
      >
        <VisibilityPicker
          legend="Quem vê esta lista"
          description="Para outras pessoas, vale o mais restrito entre a lista e a sua biblioteca."
          value={collection.visibility}
          onChange={(visibility) => {
            update.mutate({ collectionId: collection.id, changes: { visibility } });
          }}
        />
        <label className="flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:justify-between">
          <span className="font-medium">Capa</span>
          <Select
            value={collection.coverUserGameId ?? ''}
            onChange={(event) => {
              update.mutate({
                collectionId: collection.id,
                changes: { coverUserGameId: event.target.value || null },
              });
            }}
          >
            <option value="">Colagem das 4 primeiras capas</option>
            {inList.map((item) => (
              <option key={item.userGameId} value={item.userGameId}>
                {item.title}
              </option>
            ))}
          </Select>
        </label>
      </section>

      <section aria-labelledby="titulo-jogos-lista" className="flex flex-col gap-3">
        <h2 id="titulo-jogos-lista" className="font-display text-xl">
          {inList.length === 1 ? '1 jogo' : `${String(inList.length)} jogos`}
        </h2>
        <p className="text-sm text-muted">Arraste ou use ↑ e ↓ para mudar a ordem.</p>
        <OrderedGames collection={collection} byId={byId} />
      </section>

      <WantedGames games={wanted} />

      {editing && (
        <CollectionFormDialog
          open
          title="Nome e descrição"
          submitLabel="Salvar"
          initial={collection}
          onClose={() => {
            setEditing(false);
          }}
          onSubmit={(input) => {
            update.mutate({ collectionId: collection.id, changes: input });
          }}
        />
      )}
      <AddGamesDialog
        collection={collection}
        items={items}
        open={adding}
        onClose={() => {
          setAdding(false);
        }}
      />
    </div>
  );
}
