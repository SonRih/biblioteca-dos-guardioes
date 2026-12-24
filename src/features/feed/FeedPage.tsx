import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import type { FeedScope } from '../../domain/feed/types';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { SegmentedControl } from '../../shared/ui/SegmentedControl';
import { Skeleton } from '../../shared/ui/Skeleton';
import { FeedCard } from './FeedCard';
import { useFeed, useFeedActions } from './use-feed';

const SCOPE_OPTIONS: readonly { value: FeedScope; label: string }[] = [
  { value: 'ALL', label: 'Todos' },
  { value: 'FRIENDS', label: 'Amigos' },
  { value: 'ME', label: 'Só eu' },
];

/**
 * Feed (doc 10, ADR-057): atividades de amigos e suas, em ordem cronológica e
 * paginado. Quem vê o quê é decidido no banco pela visibilidade de cada fonte.
 */
export function FeedPage() {
  const [scope, setScope] = useState<FeedScope>('ALL');
  const feed = useFeed(scope);
  const { markSeen } = useFeedActions();
  const { mutate: markNewsSeen } = markSeen;

  // Abrir o feed é ver as novidades: o contador do menu zera (sem tempo real).
  useEffect(() => {
    markNewsSeen();
  }, [markNewsSeen]);

  const items = feed.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl sm:text-4xl">Feed</h1>
        <p className="max-w-2xl text-muted">
          O que você e seus amigos andam concluindo. Só aparece o que a privacidade de cada item
          deixa.{' '}
          <Link to="/configuracoes/feed" className="text-accent hover:underline">
            Escolher os tipos de atividade
          </Link>
          .
        </p>
      </header>
      <SegmentedControl label="Mostrar" options={SCOPE_OPTIONS} value={scope} onChange={setScope} />
      {feed.isPending ? (
        <div aria-busy="true" className="flex flex-col gap-3">
          <p className="sr-only">Carregando o feed</p>
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : feed.isError ? (
        <p className="text-muted">Não foi possível carregar o feed agora.</p>
      ) : items.length === 0 ? (
        <EmptyState
          title="Nada por aqui ainda"
          description={
            scope === 'ME'
              ? 'Quando você concluir um jogo ou subir de nível, a atividade aparece aqui.'
              : 'Quando você ou seus amigos concluírem jogos, as atividades aparecem aqui. A biblioteca continua completa sem amigos.'
          }
          action={
            <Link to="/amigos" className="text-accent hover:underline">
              Encontrar amigos
            </Link>
          }
        />
      ) : (
        // Em grade (23/12): a tela larga mostra várias atividades lado a lado.
        <ul
          aria-label="Atividades"
          className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,24rem),1fr))] items-start gap-4"
        >
          {items.map((item) => (
            <li key={item.activityId}>
              <FeedCard item={item} />
            </li>
          ))}
        </ul>
      )}
      {feed.hasNextPage && (
        <Button
          variant="secondary"
          className="self-center"
          loading={feed.isFetchingNextPage}
          onClick={() => {
            void feed.fetchNextPage();
          }}
        >
          Carregar mais
        </Button>
      )}
    </div>
  );
}
