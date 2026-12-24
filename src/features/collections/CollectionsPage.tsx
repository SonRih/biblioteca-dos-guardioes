import { useState } from 'react';
import { Link } from 'react-router';

import { collectionSuggestions } from '../../domain/collections/collections';
import colecao from '../../shared/arte/colecao.webp';
import { uuidv7 } from '../../shared/id';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PageHeader } from '../../shared/ui/PageHeader';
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
        <div className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-4">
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
      <PageHeader
        title="Coleções"
        description="Listas que você monta, como uma franquia ou os jogos da squad. Elas só organizam: nada muda no status."
      >
        <Button
          onClick={() => {
            setCreating(true);
          }}
        >
          Nova lista
        </Button>
      </PageHeader>

      {data.length === 0 && (
        <EmptyState
          art={colecao}
          title="Monte sua primeira lista"
          description="Dê um nome, junte os jogos e escolha quem vê. Ou comece com uma das ideias abaixo."
          action={
            <Button
              onClick={() => {
                setCreating(true);
              }}
            >
              Criar uma lista
            </Button>
          }
        />
      )}

      {data.length > 0 && (
        <ul
          aria-label="Suas listas"
          className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-5"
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
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-3">
            {suggestions.map((suggestion) => (
              <li key={suggestion.name}>
                <button
                  type="button"
                  aria-label={`Criar a lista ${suggestion.name}`}
                  aria-describedby={`ideia-${suggestion.name.replaceAll(' ', '-')}`}
                  onClick={() => {
                    createList(suggestion);
                  }}
                  className="flex h-full w-full flex-col gap-1 rounded-xl border border-border bg-surface p-4 text-left transition-colors hover:border-accent/60 hover:bg-surface-raised"
                >
                  <span className="flex items-center justify-between gap-2 font-display">
                    {suggestion.name}
                    <span aria-hidden="true" className="text-xl leading-none text-accent">
                      +
                    </span>
                  </span>
                  <span
                    id={`ideia-${suggestion.name.replaceAll(' ', '-')}`}
                    aria-hidden="true"
                    className="text-sm text-muted"
                  >
                    {suggestion.description}
                  </span>
                </button>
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
