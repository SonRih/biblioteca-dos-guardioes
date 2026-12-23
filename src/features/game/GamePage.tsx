import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';

import type { LibraryItem } from '../../domain/library/library';
import { cn } from '../../shared/cn';
import { completionTimes } from '../../domain/journey/completion-time';
import { formatDuration } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { MasterpieceBadge } from '../../shared/ui/MasterpieceBadge';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Skeleton } from '../../shared/ui/Skeleton';
import { GameCollectionsSection } from '../collections/components';
import { GameWishlistSection } from '../wishlist/components';
import { GameActionsDialog } from '../library/components/GameActionsDialog';
import { statusText, TRACKING_LABELS } from '../library/labels';
import { useMyLibrary, useToggleFavorite } from '../library/use-library';
import { AchievementsTab } from '../journey/components/AchievementsTab';
import { CapturesTab } from '../journey/components/CapturesTab';
import { CompletionsTab } from '../journey/components/CompletionsTab';
import { JourneyTab } from '../journey/components/JourneyTab';
import { LogSessionDialog } from '../journey/components/LogSessionDialog';
import { GameConflicts } from '../sync/ConflictNotice';
import { StartSessionButton } from '../timer/components';
import { useJourney } from '../journey/use-journey';
import { IgdbLinkSuggestion } from './components/IgdbLinkSuggestion';
import { MergeSection } from './components/MergeSection';
import {
  GameDetails,
  PrivateNotes,
  RatingReview,
  StatusHistory,
} from './components/OverviewSections';
import { PlaytimeSection } from './components/PlaytimeSection';
import { StoreInfo } from './components/StoreInfo';
import { PurchasesSection } from '../purchases/PurchasesSection';
import { GAME_TABS, type GameTab } from './labels';
import { useGameDetail } from './use-game';

function GameHeader({ item }: { item: LibraryItem }) {
  const [actionsOpen, setActionsOpen] = useState(false);
  const [sessionOpen, setSessionOpen] = useState(false);
  const favorite = useToggleFavorite();
  // Duração de conclusão não é tempo de jogo (ADR-016, ADR-045): informada à parte, nunca somada.
  const journey = useJourney(item.userGameId);
  const forCompletion = completionTimes(journey.data?.completions ?? []);
  const detail = useGameDetail(item.userGameId);
  const sessionsSeconds =
    detail.data?.playtime.find((entry) => entry.source === 'SESSIONS')?.totalSeconds ?? 0;
  const steamSeconds = detail.data?.playtime.find(
    (entry) => entry.source === 'STEAM',
  )?.totalSeconds;
  const year = item.firstRelease.date?.slice(0, 4);
  return (
    <header className="relative overflow-hidden rounded-2xl border border-border-strong bg-surface">
      {item.bannerUrl && (
        <img
          src={item.bannerUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full object-cover opacity-25"
        />
      )}
      <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-end sm:p-6">
        <CoverImage
          title={item.title}
          url={item.coverUrl}
          eager
          className="w-32 shrink-0 sm:w-44"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h1 className="flex flex-wrap items-center gap-3 font-display text-3xl sm:text-4xl">
            {item.title}
            {item.masterpiece && item.rating === 10 && <MasterpieceBadge className="text-sm" />}
          </h1>
          <p className="text-sm text-muted">
            {[
              year,
              TRACKING_LABELS[item.trackingMode].label,
              item.isManual ? 'Cadastrado por você' : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <p className="text-lg">{statusText(item)}</p>
          <p className="text-sm text-muted">
            {forCompletion.length > 0
              ? // "Tempo real 0 h · Steam — · Para zerar: 6 h 20 (1ª) · 5 h (2ª)": três tempos, três
                // significados, nunca somados (14.2C).
                `Tempo real ${sessionsSeconds > 0 ? formatDuration(sessionsSeconds) : '0 h'} · Steam ${steamSeconds ? formatDuration(steamSeconds) : '—'} · Para zerar: ${forCompletion
                  .map(
                    (entry) =>
                      `${formatDuration(entry.seconds).replace(' min', '')} (${String(entry.ordinal)}ª)`,
                  )
                  .join(' · ')}`
              : item.playtimeSeconds > 0
                ? `${formatDuration(item.playtimeSeconds)} jogadas`
                : 'Sem tempo registrado'}
            {item.completionCount > 0 &&
              ` · ${item.completionCount === 1 ? '1 conclusão' : `${String(item.completionCount)} conclusões`}`}
            {item.progressPercent !== null && ` · ${String(item.progressPercent)}% de progresso`}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <StartSessionButton item={item} />
            <Button
              variant="secondary"
              onClick={() => {
                setSessionOpen(true);
              }}
            >
              Registrar sessão
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setActionsOpen(true);
              }}
            >
              Mudar status e destaque
            </Button>
            <Button
              variant="secondary"
              aria-pressed={item.favorite}
              onClick={() => {
                favorite.mutate(item);
              }}
            >
              {item.favorite ? '★ Favorito' : '☆ Favoritar'}
            </Button>
          </div>
        </div>
      </div>
      <GameActionsDialog
        item={item}
        open={actionsOpen}
        onClose={() => {
          setActionsOpen(false);
        }}
      />
      <LogSessionDialog
        game={item}
        open={sessionOpen}
        onClose={() => {
          setSessionOpen(false);
        }}
      />
    </header>
  );
}

function Overview({ item }: { item: LibraryItem }) {
  const detail = useGameDetail(item.userGameId);
  if (detail.isPending) {
    return (
      <div aria-busy="true" aria-label="Carregando detalhes" className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    );
  }
  if (detail.isError) {
    return (
      <EmptyState
        title="Não foi possível carregar os detalhes"
        description="Verifique a conexão e tente de novo."
        action={
          <Button variant="secondary" onClick={() => void detail.refetch()}>
            Tentar de novo
          </Button>
        }
      />
    );
  }
  return (
    <div className="flex flex-col gap-10">
      {item.isManual && <IgdbLinkSuggestion item={item} />}
      <div className="grid gap-10 lg:grid-cols-2">
        <div className="flex flex-col gap-10">
          <PlaytimeSection detail={detail.data} />
          <PurchasesSection item={item} />
          <StatusHistory history={detail.data.history} />
        </div>
        <div className="flex flex-col gap-10">
          <RatingReview item={item} detail={detail.data} />
          <PrivateNotes detail={detail.data} />
          <StoreInfo item={item} detail={detail.data} />
          <GameDetails item={item} detail={detail.data} />
          <GameCollectionsSection item={item} />
          <GameWishlistSection gameId={item.gameId} title={item.title} />
          <MergeSection item={item} detail={detail.data} />
        </div>
      </div>
    </div>
  );
}

function TabPanel({ tab, item }: { tab: GameTab; item: LibraryItem }) {
  switch (tab) {
    case 'visao-geral':
      return <Overview item={item} />;
    case 'jornada':
      return <JourneyTab item={item} />;
    case 'conclusoes':
      return <CompletionsTab item={item} />;
    case 'capturas':
      return <CapturesTab item={item} />;
    case 'conquistas':
      return <AchievementsTab item={item} />;
  }
}

function Tabs({ active, onSelect }: { active: GameTab; onSelect: (tab: GameTab) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (delta === 0) {
      return;
    }
    event.preventDefault();
    const next = (index + delta + GAME_TABS.length) % GAME_TABS.length;
    const tab = GAME_TABS[next];
    if (tab) {
      onSelect(tab.id);
      refs.current[next]?.focus();
    }
  };
  return (
    <div
      role="tablist"
      aria-label="Seções do jogo"
      className="flex gap-1 overflow-x-auto border-b border-border"
    >
      {GAME_TABS.map((tab, index) => (
        <button
          key={tab.id}
          ref={(element) => {
            refs.current[index] = element;
          }}
          id={`${id}-${tab.id}`}
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          aria-controls="painel-jogo"
          tabIndex={active === tab.id ? 0 : -1}
          onKeyDown={(event) => {
            onKeyDown(event, index);
          }}
          onClick={() => {
            onSelect(tab.id);
          }}
          className={cn(
            '-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm transition-colors',
            active === tab.id
              ? 'border-accent text-text'
              : 'border-transparent text-muted hover:text-text',
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/** Página do jogo (doc 03/17 §7): visão geral e a jornada nas abas (Fase 5). */
export function GamePage() {
  const { userGameId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const library = useMyLibrary();
  const tab =
    GAME_TABS.find((candidate) => candidate.id === params.get('aba'))?.id ?? 'visao-geral';
  const item = library.data?.find((candidate) => candidate.userGameId === userGameId);

  if (library.isPending) {
    return <Skeleton className="h-72 w-full" />;
  }
  if (!item) {
    return (
      <EmptyState
        title="Este jogo não está na sua biblioteca"
        description="Ele pode ter ido para a lixeira, ou o link está incompleto."
        action={
          <Link to="/biblioteca" className="text-accent hover:underline">
            Voltar para a biblioteca
          </Link>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Link to="/biblioteca" className="text-sm text-accent hover:underline">
        ← Biblioteca
      </Link>
      <GameConflicts userGameId={item.userGameId} />
      <GameHeader item={item} />
      <Tabs
        active={tab}
        onSelect={(next) => {
          setParams(next === 'visao-geral' ? {} : { aba: next }, { replace: true });
        }}
      />
      <div
        id="painel-jogo"
        role="tabpanel"
        aria-label={GAME_TABS.find((candidate) => candidate.id === tab)?.label}
      >
        <TabPanel tab={tab} item={item} />
      </div>
    </div>
  );
}
