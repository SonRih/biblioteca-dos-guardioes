import { useState, type SyntheticEvent } from 'react';
import { Link } from 'react-router';

import {
  collectionInputSchema,
  coverUrls,
  type Collection,
  type CollectionInput,
} from '../../domain/collections/collections';
import type { LibraryItem } from '../../domain/library/library';
import { cn } from '../../shared/cn';
import { uuidv7 } from '../../shared/id';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { Field, TextField } from '../../shared/ui/Field';
import { Textarea } from '../../shared/ui/Textarea';
import {
  useAddToCollection,
  useCollections,
  useCreateCollection,
  useRemoveFromCollection,
} from './use-collections';

/**
 * Capa da lista: a escolhida, ou a colagem das 4 primeiras capas (ADR-047).
 * Decorativa: o nome da lista vem sempre ao lado.
 */
export function CollectionCover({
  collection,
  coverOf,
  className,
}: {
  collection: Pick<Collection, 'coverUserGameId' | 'userGameIds' | 'name'>;
  coverOf: (userGameId: string) => string | null | undefined;
  className?: string;
}) {
  const urls = coverUrls(collection, coverOf);
  return (
    <div
      aria-hidden="true"
      className={cn(
        'grid aspect-[3/4] overflow-hidden rounded-lg border border-border bg-surface-raised',
        urls.length === 2 && 'grid-cols-2',
        urls.length > 2 && 'grid-cols-2 grid-rows-2',
        className,
      )}
    >
      {urls.length === 0 ? (
        <span className="flex items-center justify-center p-3 text-center font-display text-lg text-muted">
          {collection.name}
        </span>
      ) : (
        urls.map((url, index) => (
          <CollageTile
            key={`${url}-${String(index)}`}
            url={url}
            className={cn(urls.length === 3 && index === 2 && 'col-span-2')}
          />
        ))
      )}
    </div>
  );
}

/** Nome e descrição de uma lista (criar ou renomear). */
export function CollectionFormDialog({
  open,
  onClose,
  title,
  initial,
  submitLabel,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  initial?: { name: string; description: string | null };
  submitLabel: string;
  onSubmit: (input: CollectionInput) => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [errors, setErrors] = useState<{ name?: string; description?: string }>({});

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    const parsed = collectionInputSchema.safeParse({ name, description });
    if (!parsed.success) {
      const issueFor = (field: string) =>
        parsed.error.issues.find((issue) => issue.path[0] === field)?.message;
      setErrors({ name: issueFor('name'), description: issueFor('description') });
      return;
    }
    onSubmit(parsed.data);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <TextField
          label="Nome"
          value={name}
          maxLength={80}
          error={errors.name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <Field label="Descrição (opcional)" error={errors.description}>
          {(control) => (
            <Textarea
              {...control}
              rows={3}
              maxLength={500}
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
              }}
            />
          )}
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit">{submitLabel}</Button>
        </div>
      </form>
    </Dialog>
  );
}

/**
 * Em quais listas o jogo está (marcar adiciona, desmarcar tira) e criar uma
 * lista nova já com ele. Listas não mudam status (ADR-012).
 */
export function AddToCollectionDialog({
  item,
  open,
  onClose,
}: {
  item: Pick<LibraryItem, 'userGameId' | 'title'>;
  open: boolean;
  onClose: () => void;
}) {
  const lists = useCollections();
  const add = useAddToCollection();
  const remove = useRemoveFromCollection();
  const create = useCreateCollection();
  const [creating, setCreating] = useState(false);
  const data = lists.data ?? [];

  return (
    <>
      <Dialog
        open={open && !creating}
        onClose={onClose}
        title={`Listas de ${item.title}`}
        description="Listas só organizam: o status do jogo não muda."
      >
        <div className="flex flex-col gap-4">
          {lists.isPending ? (
            <p className="text-sm text-muted">Carregando suas listas…</p>
          ) : data.length === 0 ? (
            <p className="text-sm text-muted">Você ainda não tem listas.</p>
          ) : (
            <fieldset className="flex flex-col gap-2">
              <legend className="sr-only">Listas</legend>
              {data.map((collection) => {
                const checked = collection.userGameIds.includes(item.userGameId);
                return (
                  <label key={collection.id} className="flex items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const variables = {
                          collectionId: collection.id,
                          userGameId: item.userGameId,
                          listName: collection.name,
                        };
                        if (checked) {
                          remove.mutate(variables);
                        } else {
                          add.mutate(variables);
                        }
                      }}
                    />
                    <span>{collection.name}</span>
                    <span className="text-muted">
                      {collection.userGameIds.length === 1
                        ? '1 jogo'
                        : `${String(collection.userGameIds.length)} jogos`}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          )}
          <div className="flex flex-wrap justify-between gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setCreating(true);
              }}
            >
              Nova lista com este jogo
            </Button>
            <Button variant="ghost" onClick={onClose}>
              Pronto
            </Button>
          </div>
        </div>
      </Dialog>
      {creating && (
        <CollectionFormDialog
          open
          title="Nova lista"
          submitLabel="Criar e adicionar"
          onClose={() => {
            setCreating(false);
          }}
          onSubmit={(input) => {
            const collectionId = uuidv7();
            create.mutate(
              { collectionId, input, sortOrder: data.length },
              {
                onSuccess: () => {
                  add.mutate({
                    collectionId,
                    userGameId: item.userGameId,
                    listName: input.name,
                  });
                },
              },
            );
          }}
        />
      )}
    </>
  );
}

/** Ação rápida do card: abre as listas do jogo. */
export function ListsButton({ item, className }: { item: LibraryItem; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={`Listas de ${item.title}`}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
        }}
        className={cn(
          'rounded-md border border-border-strong bg-background/80 px-2 py-1 text-sm text-muted hover:text-text',
          className,
        )}
      >
        + Lista
      </button>
      <AddToCollectionDialog
        item={item}
        open={open}
        onClose={() => {
          setOpen(false);
        }}
      />
    </>
  );
}

/** "Nas suas listas" da página do jogo. */
export function GameCollectionsSection({ item }: { item: LibraryItem }) {
  const lists = useCollections();
  const [open, setOpen] = useState(false);
  const mine = (lists.data ?? []).filter((collection) =>
    collection.userGameIds.includes(item.userGameId),
  );
  return (
    <section aria-labelledby="titulo-nas-listas" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="titulo-nas-listas" className="font-display text-xl">
          Nas suas listas
        </h2>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setOpen(true);
          }}
        >
          Gerenciar listas
        </Button>
      </div>
      {mine.length === 0 ? (
        <p className="text-sm text-muted">Este jogo não está em nenhuma lista.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {mine.map((collection) => (
            <li key={collection.id}>
              <Link
                to={`/colecoes/${collection.id}`}
                className="inline-block rounded-full border border-border px-3 py-1 text-sm hover:border-accent"
              >
                {collection.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <AddToCollectionDialog
        item={item}
        open={open}
        onClose={() => {
          setOpen(false);
        }}
      />
    </section>
  );
}

/** Pedaço da colagem; imagem que falha vira um bloco neutro (como no CoverImage). */
function CollageTile({ url, className }: { url: string; className?: string | false }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <span className={cn('bg-surface-raised', className)} />;
  }
  return (
    <img
      src={url}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      className={cn('size-full object-cover', className)}
      onError={() => {
        setFailed(true);
      }}
    />
  );
}
