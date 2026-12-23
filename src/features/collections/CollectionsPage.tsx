import { useState } from 'react';
import { Link } from 'react-router';

import { collectionSuggestions } from '../../domain/collections/collections';
import { uuidv7 } from '../../shared/id';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useUserClock } from '../journey/use-journey';
import { useMyLibrary } from '../library/use-library';
import { CollectionCover, CollectionFormDialog } from './components';
import { VISIBILITY_TEXT } from './labels';
import { useCollections, useCreateCollection } from './use-collections';

/**
 * Coleções (Fase 7A): listas pessoais com nomes humanos. Vazio, sugere listas
 * que só são criadas se o usuário escolher (doc 16). Listas só organizam.
 */
export function CollectionsPage() {
  const lists = useCollections();
  const library = useMyLibrary();
  const create = useCreateCollection();
  const { today } = useUserClock();
  const [creating, setCreating] = useState(false);
  const covers = new Map((library.data ?? []).map((item) => [item.userGameId, item.coverUrl]));
  const data = lists.data ?? [];
  const createList = (input: { name: string; description: string | null }) => {
    create.mutate({ collectionId: uuidv7(), input, sortOrder: data.length });
  };

  if (lists.isPending) {
    return (
      <div aria-busy="true" aria-label="Carregando suas listas" className="flex flex-col gap-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6">
          <Skeleton className="aspect-[3/4]" />
          <Skeleton className="aspect-[3/4]" />
        </div>
      </div>
    );
  }
  if (lists.isError) {
    return (
      <EmptyState
        title="Não foi possível carregar suas listas"
        description="Verifique a conexão e tente de novo."
        action={
          <Button variant="secondary" onClick={() => void lists.refetch()}>
            Tentar de novo
          </Button>
        }
      />
    );
  }

  const suggestions = collectionSuggestions(Number(today.slice(0, 4))).filter(
    (suggestion) => !data.some((item) => item.name === suggestion.name),
  );

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-3xl">Coleções</h1>
          <p className="text-muted">
            Listas que você monta — por exemplo, uma franquia ou jogos para jogar com a squad. Elas
            só organizam: nada muda no status.
          </p>
        </div>
        <Button
          onClick={() => {
            setCreating(true);
          }}
        >
          Nova lista
        </Button>
      </header>

      {data.length > 0 && (
        <ul
          aria-label="Suas listas"
          className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6"
        >
          {data.map((collection) => (
            <li key={collection.id}>
              <Link
                to={`/colecoes/${collection.id}`}
                className="group flex flex-col gap-2 rounded-lg focus-visible:outline-2"
              >
                <CollectionCover
                  collection={collection}
                  coverOf={(id) => covers.get(id)}
                  className="transition group-hover:border-accent"
                />
                <span className="font-display text-lg group-hover:text-accent">
                  {collection.name}
                </span>
                <span className="text-sm text-muted">
                  {collection.userGameIds.length === 1
                    ? '1 jogo'
                    : `${String(collection.userGameIds.length)} jogos`}
                  {' · '}
                  {VISIBILITY_TEXT[collection.visibility]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {suggestions.length > 0 && (
        <section aria-labelledby="titulo-sugestoes" className="flex flex-col gap-3">
          <h2 id="titulo-sugestoes" className="font-display text-xl">
            {data.length === 0 ? 'Comece com uma destas' : 'Mais ideias de lista'}
          </h2>
          {data.length === 0 && (
            <p className="text-sm text-muted">
              Nada é criado sozinho: escolha as que fizerem sentido para você.
            </p>
          )}
          <ul className="flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <li key={suggestion.name}>
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Criar a lista ${suggestion.name}`}
                  title={suggestion.description}
                  onClick={() => {
                    createList(suggestion);
                  }}
                >
                  + {suggestion.name}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {creating && (
        <CollectionFormDialog
          open
          title="Nova lista"
          submitLabel="Criar lista"
          onClose={() => {
            setCreating(false);
          }}
          onSubmit={createList}
        />
      )}
    </div>
  );
}
