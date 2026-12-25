import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Link, useParams, useSearchParams } from 'react-router';

import type { LibraryItem } from '../../domain/library/library';
import { cn } from '../../shared/cn';
import type { UserGameStatus } from '../../domain/library/types';
import { ArtBackdrop } from '../../shared/ui/ArtBackdrop';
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
import { CaptureStrip } from './components/CaptureStrip';
import { GameFacts } from './components/GameFacts';
import { IgdbLinkSuggestion } from './components/IgdbLinkSuggestion';
import { MergeSection } from './components/MergeSection';
import {
  GameDetails,
  PrivateNotes,
  RatingSection,
  ReviewSection,
  StatusHistory,
} from './components/OverviewSections';
import { PlaytimeSection } from './components/PlaytimeSection';
import { StoreInfo } from './components/StoreInfo';
import { PurchasesSection } from '../purchases/PurchasesSection';
import { GAME_TABS, type GameTab } from './labels';
import { useGameDetail } from './use-game';

/** Cor de cada status, só no selo: o texto continua dizendo qual é. */
const STATUS_TONES: Record<UserGameStatus, string> = {
  BACKLOG: 'bg-[#1f3f63] text-[#cfe4ff]',
  PLAYING: 'bg-[#17503a] text-[#c4f5dc]',
  ON_HOLD: 'bg-[#5a3f0e] text-[#ffe2a6]',
  DROPPED: 'bg-[#5c2222] text-[#ffd3cf]',
  COMPLETED: 'bg-gold text-[#1a1408]',
};

function GameHeader({ item }: { item: LibraryItem }) {
  const [actionsOpen, setActionsOpen] = useState(false);
  const [sessionOpen, setSessionOpen] = useState(false);
  const favorite = useToggleFavorite();
  const year = item.firstRelease.date?.slice(0, 4);
  return (
    <header className="relative isolate overflow-hidden rounded-3xl border border-white/12 bg-surface">
      {/* A arte do próprio jogo enche o cabeçalho; sem ela, a capa desfocada. */}
      {(item.coverUrl ?? item.bannerUrl) && (
        <img
          src={item.coverUrl ?? item.bannerUrl ?? ''}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 -z-10 size-full scale-125 object-cover opacity-75 blur-3xl saturate-150"
        />
      )}
      {item.bannerUrl && (
        <img
          src={item.bannerUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 -z-10 size-full object-cover object-[50%_25%] [mask-image:linear-gradient(black_35%,transparent)] sm:[mask-image:linear-gradient(90deg,transparent_12rem,black_48rem)]"
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 from-15% via-black/50 via-55% to-black/15 sm:bg-[linear-gradient(90deg,rgb(0_0_0/0.72)_14rem,rgb(0_0_0/0.58)_40rem,transparent_68rem)]"
      />
      <div className="relative flex flex-col gap-5 p-5 pt-16 sm:min-h-80 sm:flex-row sm:items-end sm:gap-8 sm:p-8">
        <CoverImage
          title={item.title}
          url={item.coverUrl}
          eager
          className="w-32 shrink-0 shadow-2xl shadow-black/70 sm:w-52"
        />
        <div className="flex min-w-0 max-w-3xl flex-1 flex-col gap-3">
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <span className={cn('rounded-full px-3 py-1 font-semibold', STATUS_TONES[item.status])}>
              {statusText(item)}
            </span>
            {[
              year,
              TRACKING_LABELS[item.trackingMode].label,
              item.isManual ? 'Cadastrado por você' : null,
            ]
              .filter(Boolean)
              .map((text) => (
                <span key={text} className="rounded-full bg-black/45 px-3 py-1 text-text/90">
                  {text}
                </span>
              ))}
          </p>
          <h1 className="flex flex-wrap items-center gap-3 font-display text-3xl leading-tight text-balance [text-shadow:0_2px_18px_rgb(0_0_0/0.55)] sm:text-5xl">
            {item.title}
            {item.masterpiece && item.rating === 10 && <MasterpieceBadge className="text-sm" />}
          </h1>
          <div className="mt-2 flex flex-wrap gap-2">
            <StartSessionButton item={item} variant="primary" />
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
      <GameFacts item={item} />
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

/**
 * Painéis da visão geral: cada um com a sua cor de luz. A linha enche a largura toda e os painéis da
 * mesma linha têm a mesma altura, qualquer que seja a quantidade (um painel vazio some).
 */
function Panel({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <div
      className="game-panel flex min-w-0 flex-[1_1_100%] empty:hidden md:flex-[1_1_26rem]"
      style={{ '--tone': tone } as CSSProperties}
    >
      {children}
    </div>
  );
}

/** Dois painéis curtos, um sobre o outro, da altura do vizinho comprido. */
function Stack({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-[1_1_100%] flex-col gap-4 md:flex-[1_1_26rem] md:[&>*]:flex-auto">
      {children}
    </div>
  );
}

const TONES = {
  time: '#f0a63a',
  rating: '#e9c46a',
  review: '#6fa8ff',
  about: '#a98bff',
  details: '#5ad1c0',
  history: '#ff9a5a',
  notes: '#8fd46a',
  money: '#5fd08f',
  lists: '#6fa8ff',
  wish: '#ff7f9f',
  swap: '#a1a1aa',
};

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
    <div className="flex flex-col gap-4">
      {item.isManual && <IgdbLinkSuggestion item={item} />}
      <CaptureStrip item={item} />
      <div className="flex flex-wrap gap-4">
        <Panel tone={TONES.time}>
          <PlaytimeSection detail={detail.data} />
        </Panel>
        <Stack>
          {' '}
          <Panel tone={TONES.rating}>
            <RatingSection item={item} />
          </Panel>
          <Panel tone={TONES.notes}>
            <PrivateNotes detail={detail.data} />
          </Panel>
        </Stack>
        <Stack>
          {' '}
          <Panel tone={TONES.review}>
            <ReviewSection item={item} detail={detail.data} />
          </Panel>
          <Panel tone={TONES.history}>
            <StatusHistory history={detail.data.history} />
          </Panel>
        </Stack>{' '}
        <Panel tone={TONES.about}>
          <StoreInfo item={item} detail={detail.data} />
        </Panel>
        <Stack>
          <Panel tone={TONES.details}>
            <GameDetails item={item} detail={detail.data} />
          </Panel>
          <Panel tone={TONES.lists}>
            <GameCollectionsSection item={item} />
          </Panel>
        </Stack>
        <Stack>
          <Panel tone={TONES.money}>
            <PurchasesSection item={item} />
          </Panel>
          <Panel tone={TONES.wish}>
            <GameWishlistSection gameId={item.gameId} title={item.title} />
          </Panel>
        </Stack>
        <Panel tone={TONES.swap}>
          <MergeSection item={item} detail={detail.data} />
        </Panel>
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
      className="flex w-full gap-1 overflow-x-auto rounded-2xl border border-white/10 bg-black/35 p-1.5 backdrop-blur-md"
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
            'flex-1 whitespace-nowrap rounded-xl px-4 py-2 text-sm transition-colors',
            active === tab.id
              ? 'bg-accent font-semibold text-on-accent'
              : 'text-text/80 hover:bg-white/8 hover:text-text',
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
    <div className="relative isolate flex flex-col gap-6">
      <ArtBackdrop art={item.bannerUrl ?? item.coverUrl} />
      <Link to="/biblioteca" className="text-sm text-accent hover:underline tap">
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
