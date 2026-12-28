import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { groupFeed } from '../../domain/feed/group';
import type { FeedScope } from '../../domain/feed/types';
import { cn } from '../../shared/cn';
import { formatLocalDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PageHeader } from '../../shared/ui/PageHeader';
import { SegmentedControl } from '../../shared/ui/SegmentedControl';
import { Skeleton } from '../../shared/ui/Skeleton';
import { CaptureGallery, ReviewList } from './CommunityGalleries';
import { CommunitySide } from './CommunitySide';
import { AddedGamesCard, FeedCard } from './FeedCard';
import { PostComposer } from './PostComposer';
import { useFeed, useFeedActions } from './use-feed';

const SCOPE_OPTIONS: readonly { value: FeedScope; label: string }[] = [
  { value: 'ALL', label: 'Todos' },
  { value: 'FRIENDS', label: 'Amigos' },
  { value: 'ME', label: 'Só eu' },
];
const TABS = [
  { value: 'atividade', label: 'Atividade' },
  { value: 'capturas', label: 'Capturas' },
  { value: 'analises', label: 'Análises' },
] as const;

const todayKey = (offset = 0) => {
  const date = new Date();
  date.setDate(date.getDate() - offset);
  return date.toLocaleDateString('sv-SE');
};
const dayLabel = (day: string) =>
  day === todayKey() ? 'Hoje' : day === todayKey(1) ? 'Ontem' : formatLocalDate(day, 'long');

function ActivityFeed({ scope }: { scope: FeedScope }) {
  const feed = useFeed(scope);
  const items = feed.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <div className="flex flex-col gap-6">
      <PostComposer />
      {feed.isPending ? (
        <div aria-busy="true" className="flex flex-col gap-4">
          <p className="sr-only">Carregando o feed</p>
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : feed.isError ? (
        <p className="text-muted">Não foi possível carregar o feed agora.</p>
      ) : items.length === 0 ? (
        <EmptyState
          title="Nada por aqui ainda"
          description={
            scope === 'ME'
              ? 'Escreva algo ali em cima, zere um jogo ou suba de nível: aparece aqui.'
              : 'O que você e seus amigos publicam e zeram aparece aqui. A biblioteca continua completa sem amigos.'
          }
          action={
            <Link to="/amigos" className="text-accent hover:underline">
              Encontrar amigos
            </Link>
          }
        />
      ) : (
        <div role="list" aria-label="Atividades" className="flex flex-col gap-8">
          {groupFeed(items).map(({ day, entries }) => (
            <section
              key={day}
              role="listitem"
              aria-labelledby={`dia-${day}`}
              className="flex flex-col gap-3"
            >
              <h2 id={`dia-${day}`} className="font-display text-lg">
                {dayLabel(day)}
              </h2>
              <div className="gap-4 4xl:columns-2 [&>*]:mb-4 [&>*]:break-inside-avoid">
                {entries.map((entry) =>
                  entry.kind === 'added' ? (
                    <AddedGamesCard key={entry.items[0].activityId} items={entry.items} />
                  ) : (
                    <FeedCard key={entry.item.activityId} item={entry.item} />
                  ),
                )}
              </div>
            </section>
          ))}
        </div>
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

/**
 * Comunidade (doc 10, ADR-057, ADR-111): publicações e atividades por dia, a parede de capturas e as
 * análises. Quem vê o quê é decidido no banco pela visibilidade de cada fonte.
 */
export function FeedPage() {
  const [scope, setScope] = useState<FeedScope>('ALL');
  const [params] = useSearchParams();
  const tab = TABS.find(({ value }) => value === params.get('aba'))?.value ?? 'atividade';
  const { markSeen } = useFeedActions();
  const { mutate: markNewsSeen } = markSeen;

  // Abrir o feed é ver as novidades: o contador do menu zera (sem tempo real).
  useEffect(() => {
    markNewsSeen();
  }, [markNewsSeen]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Comunidade"
        description="O que você e seus amigos jogam, publicam e zeram. Só aparece o que a privacidade de cada um deixa."
      />
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border">
        <nav aria-label="Seções da Comunidade" className="flex gap-1">
          {TABS.map(({ value, label }) => (
            <Link
              key={value}
              to={value === 'atividade' ? '/feed' : `/feed?aba=${value}`}
              aria-current={tab === value ? 'page' : undefined}
              className={cn(
                '-mb-px border-b-2 px-3 py-3 font-medium sm:px-5',
                tab === value
                  ? 'border-accent text-accent'
                  : 'border-transparent text-muted hover:text-text',
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="pb-3">
          <SegmentedControl
            label="Mostrar"
            options={SCOPE_OPTIONS}
            value={scope}
            onChange={setScope}
          />
        </div>
      </div>
      {tab === 'capturas' ? (
        <CaptureGallery scope={scope} />
      ) : tab === 'analises' ? (
        <ReviewList scope={scope} />
      ) : (
        <div className="grid gap-10 lg:grid-cols-[minmax(0,64rem)_minmax(17rem,1fr)] 4xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0">
            <ActivityFeed scope={scope} />
          </div>
          <CommunitySide />
        </div>
      )}
    </div>
  );
}
