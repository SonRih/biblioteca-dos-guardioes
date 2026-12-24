import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { moveItem, moveTo, type Collection } from '../../domain/collections/collections';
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
  const [query, setQuery] = useState('');
  const term = query.trim().toLocaleLowerCase('pt-BR');
  const candidates = items
    .filter((item) => !collection.userGameIds.includes(item.userGameId))
    .filter((item) => !term || item.title.toLocaleLowerCase('pt-BR').includes(term))
    .slice(0, 30);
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
        <div className="flex justify-end">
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

/** Detalhe da lista (Fase 7A): nome, descrição, visibilidade, capa e ordem manual. */
export function CollectionDetailPage() {
  const { collectionId = '' } = useParams();
  const navigate = useNavigate();
  const lists = useCollections();
  const library = useMyLibrary();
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
              Renomear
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

      {editing && (
        <CollectionFormDialog
          open
          title="Renomear lista"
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
