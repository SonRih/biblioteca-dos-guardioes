import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { heroRoom, titleName } from '../../domain/companions/display';
import { partnershipRank } from '../../domain/companions/partnership';
import {
  companionKey,
  companionLabel,
  type Companion,
  type CompanionOverview,
} from '../../domain/companions/types';
import { useLiveEffects } from '../../shared/fx/prefs';
import { motionAllowed } from '../../shared/motion';
import { formatDuration, formatLocalDate, formatPartialDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Input } from '../../shared/ui/Input';
import { Select } from '../../shared/ui/Select';
import { TurnButton } from '../characters/TurnButton';
import { QueryBlock } from '../stats/parts';
import { CompanionPortrait } from './CompanionAvatar';
import { HeroCharacterButton, MyCharacterButton } from './CharacterButtons';
import { useWardrobe } from '../progress/use-progress';
import { heroLook } from './figures';
import { HeroDialog } from './HeroDialog';
import { PartnershipMeter } from './PartnershipMeter';
import { partyArt } from './rooms';
import { featuredHero } from './featured';
import { nextRoom } from './friendship';
import { FriendshipBanner } from './FriendshipBanner';
import { RoomTour } from './RoomTour';
import {
  useCompanionActions,
  useCompanionCompletions,
  useCompanionOverview,
  useCompanions,
  useMyLook,
} from './use-companions';

type Order = 'nivel' | 'recente' | 'nome';

const ORDER_LABELS: Record<Order, string> = {
  nivel: 'Nível de parceria',
  recente: 'Mais recente',
  nome: 'Nome',
};

const plural = (count: number, one: string, many: string) =>
  `${String(count)} ${count === 1 ? one : many}`;

function sortHeroes(items: Companion[], order: Order): Companion[] {
  const byName = (a: Companion, b: Companion) =>
    companionKey(a.name).localeCompare(companionKey(b.name), 'pt-BR');
  return [...items].sort((a, b) => {
    if (order === 'nome') return byName(a, b);
    if (order === 'recente') {
      return (b.lastCompletedOn ?? '').localeCompare(a.lastCompletedOn ?? '') || byName(a, b);
    }
    return b.gamesCount - a.gamesCount || b.completionsCount - a.completionsCount || byName(a, b);
  });
}

/** As capas dos últimos jogos que vocês zeraram, cada jogo uma vez. */
function GamesTogether({ hero }: { hero: Companion }) {
  const items = useCompanionCompletions(hero.id).data ?? [];
  const games = [...new Map(items.map((item) => [item.userGameId, item])).values()].slice(0, 5);
  if (games.length === 0) return null;
  return (
    <ul
      aria-label={`Jogos zerados com ${hero.name}`}
      className="flex flex-wrap justify-center gap-2 sm:justify-start"
    >
      {games.map((game) => (
        <li key={game.userGameId}>
          <Link
            to={`/biblioteca/jogo/${game.userGameId}?aba=conclusoes`}
            aria-label={game.title}
            title={game.title}
            className="block rounded-lg transition-transform hover:-translate-y-1"
          >
            <CoverImage title={game.title} url={game.coverUrl} className="w-11 sm:w-12" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Featured({ hero, chosen }: { hero: Companion; chosen: boolean }) {
  const live = useLiveEffects();
  const { pin } = useCompanionActions();
  const heroes = useCompanions();
  const mine = useMyLook();
  const wardrobe = useWardrobe().data;
  const next = nextRoom(hero.gamesCount);
  const [touring, setTouring] = useState(false);
  return (
    <section
      id="heroi-em-destaque"
      tabIndex={-1}
      aria-label="Herói em destaque"
      className="relative isolate overflow-hidden rounded-2xl border border-accent/50 bg-background xl:flex xl:min-h-[clamp(22rem,31.9vw-7.6rem,46rem)] xl:items-center"
    >
      {/* Banner da amizade: a sala dos dois cresce com o nível de parceria (24/12). */}
      <FriendshipBanner
        level={heroRoom(hero)}
        mine={mine}
        friend={heroLook(hero, heroes.data ?? [])}
        party={partyArt(wardrobe?.events)}
        decor={wardrobe?.decor ?? null}
      />
      <div className="group relative flex w-full flex-col items-center gap-4 p-5 text-center max-xl:-mt-10 sm:flex-row sm:gap-6 sm:p-6 sm:text-left min-[150rem]:gap-10 min-[150rem]:pl-14">
        <CompanionPortrait
          pedestal={partnershipRank(hero.gamesCount)}
          companion={hero}
          turning
          className="max-w-52 shrink-0 sm:max-w-64 2xl:max-w-72 min-[150rem]:max-w-md"
        />
        <div className="flex min-w-0 flex-1 flex-col items-center gap-3 sm:items-start">
          <span className="inline-flex items-center gap-1 rounded-full bg-accent/20 px-3 py-1 text-xs font-medium text-accent">
            <span aria-hidden="true">★</span>{' '}
            {chosen ? 'Em exibição' : hero.pinned ? 'Destaque escolhido' : 'Mais jogos juntos'}
          </span>
          <div>
            <h2 className="font-display text-3xl leading-tight">{hero.name}</h2>
            {hero.nickname && <p className="text-muted">“{hero.nickname}”</p>}
            {titleName(hero.titleKey) && (
              <p className="font-medium text-gold">{titleName(hero.titleKey)}</p>
            )}
            {hero.note && <p className="mt-1">{hero.note}</p>}
          </div>
          <PartnershipMeter games={hero.gamesCount} />
          {next && (
            <p className="max-w-xs text-sm text-balance">
              Próxima sala de vocês: <strong className="font-semibold">{next.name}</strong>, com{' '}
              {next.holds}.
            </p>
          )}
          <dl className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm sm:justify-start">
            <div>
              <dt className="text-muted">Jogos zerados juntos</dt>
              <dd className="font-display text-2xl">{hero.gamesCount}</dd>
            </div>
            {hero.firstCompletedOn && (
              <div>
                <dt className="text-muted">Primeiro zeramento juntos</dt>
                <dd className="font-display text-2xl">{formatLocalDate(hero.firstCompletedOn)}</dd>
              </div>
            )}
          </dl>
          <GamesTogether hero={hero} />
          <div className="flex flex-wrap justify-center gap-2 sm:justify-start xl:max-w-[18.5rem]">
            <Link
              to={`/companheiros/${hero.id}`}
              className="inline-flex h-10 items-center rounded-lg border border-accent px-4 font-medium text-accent hover:bg-accent/10"
            >
              Ver história
            </Link>
            <Button
              variant="secondary"
              onClick={() => {
                setTouring(true);
              }}
            >
              Ver a sala inteira
            </Button>
            <RoomTour
              hero={hero}
              open={touring}
              onClose={() => {
                setTouring(false);
              }}
            />
            <HeroCharacterButton hero={hero} />
            {!live && <TurnButton look={heroLook(hero, heroes.data ?? [])} name={hero.name} />}
            {hero.pinned && (
              <Button
                variant="ghost"
                size="sm"
                loading={pin.isPending}
                onClick={() => {
                  pin.mutate({ companionId: hero.id, pinned: false });
                }}
              >
                Tirar destaque
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Numbers({ overview }: { overview: CompanionOverview }) {
  const rate =
    overview.datedCompletions > 0
      ? Math.round((overview.togetherDated / overview.datedCompletions) * 100)
      : null;
  return (
    <section aria-labelledby="titulo-numeros-parceria" className="flex flex-col gap-3">
      <h2 id="titulo-numeros-parceria" className="font-display text-xl">
        Números da parceria
      </h2>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-xl border border-border bg-surface p-4">
          <dt className="text-sm text-muted">Heróis cadastrados</dt>
          <dd className="font-display text-3xl">{overview.heroes}</dd>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <dt className="text-sm text-muted">Jogos zerados com alguém</dt>
          <dd className="font-display text-3xl">{overview.gamesTogether}</dd>
          <dd className="text-xs text-muted">
            {plural(overview.completionsTogether, 'conclusão', 'conclusões')}
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <dt className="text-sm text-muted">Tempo para zerar junto</dt>
          <dd className="font-display text-3xl">
            {overview.togetherWithDuration > 0 ? formatDuration(overview.togetherSeconds) : '—'}
          </dd>
          <dd className="text-xs text-muted">
            {overview.togetherWithDuration > 0
              ? `soma de ${plural(overview.togetherWithDuration, 'conclusão', 'conclusões')} com tempo informado`
              : 'nenhuma conclusão junto com tempo informado'}
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <dt className="text-sm text-muted">Taxa de co-op</dt>
          <dd className="font-display text-3xl">{rate === null ? '—' : `${String(rate)}%`}</dd>
          <dd className="text-xs text-muted">
            {overview.datedCompletions > 0
              ? `${String(overview.togetherDated)} de ${plural(overview.datedCompletions, 'conclusão', 'conclusões')} com data`
              : 'sem conclusões com data'}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function Recent({ overview }: { overview: CompanionOverview }) {
  if (overview.recent.length === 0) return null;
  return (
    <section aria-labelledby="titulo-ultimos-juntos" className="flex flex-col gap-3">
      <h2 id="titulo-ultimos-juntos" className="font-display text-xl">
        Últimos zeramentos juntos
      </h2>
      <ul aria-label="Últimos zeramentos juntos" className="flex flex-col divide-y divide-border">
        {overview.recent.map((item) => (
          <li key={item.completionId} className="flex items-center gap-3 py-2">
            <CoverImage title={item.title} url={item.coverUrl} className="w-10 shrink-0" />
            <div className="min-w-0 flex-1">
              <Link
                to={`/biblioteca/jogo/${item.userGameId}?aba=conclusoes`}
                className="font-medium hover:text-accent hover:underline"
              >
                {item.title}
              </Link>
              <p className="text-sm text-muted">
                com {item.heroes.map((hero) => hero.name).join(', ')} ·{' '}
                {formatPartialDate({ date: item.completedOn, precision: item.precision })}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Gallery({
  heroes,
  shownId,
  onShow,
}: {
  heroes: Companion[];
  /** Quem está no palco 3D agora. */
  shownId: string | null;
  onShow: (id: string) => void;
}) {
  const { pin } = useCompanionActions();
  // Busca e ordem na URL (23/12): o link reabre o Salão igual.
  const [params, setParams] = useSearchParams();
  const search = params.get('busca') ?? '';
  const orderParam = params.get('ordem');
  const order: Order = orderParam && orderParam in ORDER_LABELS ? (orderParam as Order) : 'nivel';
  const setParam = (key: string, value: string, fallback: string) => {
    const next = new URLSearchParams(params);
    if (value && value !== fallback) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const setSearch = (value: string) => {
    setParam('busca', value, '');
  };
  const setOrder = (value: Order) => {
    setParam('ordem', value, 'nivel');
  };
  const key = companionKey(search);
  const shown = sortHeroes(
    heroes.filter(
      (item) =>
        key === '' ||
        companionKey(item.name).includes(key) ||
        companionKey(item.nickname ?? '').includes(key),
    ),
    order,
  );
  return (
    <section aria-labelledby="titulo-galeria" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="titulo-galeria" className="font-display text-xl">
          Seus heróis
        </h2>
        <div className="flex flex-wrap items-end gap-3">
          {heroes.length > 6 && (
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted">Buscar herói</span>
              <Input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                }}
              />
            </label>
          )}
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">Ordenar por</span>
            <Select
              value={order}
              onChange={(event) => {
                setOrder(event.target.value as Order);
              }}
            >
              {(Object.keys(ORDER_LABELS) as Order[]).map((value) => (
                <option key={value} value={value}>
                  {ORDER_LABELS[value]}
                </option>
              ))}
            </Select>
          </label>
        </div>
      </div>
      <ul
        aria-label="Companheiros"
        className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-x-4 gap-y-8 sm:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))]"
      >
        {shown.map((item) => (
          <li key={item.id} className="group relative flex flex-col items-center gap-3 text-center">
            {/* Sem bloco em volta (24/12): só o herói, em pé, e os dados embaixo. */}
            <CompanionPortrait
              pedestal={partnershipRank(item.gamesCount)}
              companion={item}
              className="max-w-60"
            />
            {item.pinned && (
              <span className="absolute right-2 top-2 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">
                ★ Destaque
              </span>
            )}
            <div className="flex w-full max-w-60 flex-1 flex-col items-center gap-2">
              <p className="w-full truncate font-display text-xl" title={companionLabel(item)}>
                {/* O card inteiro abre a história do herói (link esticado). */}
                <Link
                  to={`/companheiros/${item.id}`}
                  className="after:absolute after:inset-0 after:rounded-2xl after:content-[''] hover:text-accent focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-accent"
                >
                  {companionLabel(item)}
                </Link>
              </p>
              {titleName(item.titleKey) && (
                <p className="text-sm font-medium text-gold">{titleName(item.titleKey)}</p>
              )}
              <PartnershipMeter games={item.gamesCount} compact />
              <p className="text-sm">
                {item.gamesCount === 0
                  ? 'Ainda sem jogos zerados juntos'
                  : `${plural(item.gamesCount, 'jogo', 'jogos')} · ${plural(item.completionsCount, 'conclusão', 'conclusões')}`}
              </p>
              {item.lastCompletedOn && (
                <p className="text-xs text-muted">
                  último em {formatLocalDate(item.lastCompletedOn)}
                </p>
              )}
              {item.linkedUsername && (
                <span className="rounded-full border border-border-strong px-2 py-0.5 text-xs text-muted">
                  no app · @{item.linkedUsername}
                </span>
              )}
              <div className="relative z-10 mt-auto flex flex-wrap justify-center gap-1">
                {item.id !== shownId && (
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={`Ver ${item.name} no palco`}
                    onClick={() => {
                      onShow(item.id);
                    }}
                  >
                    Ver no palco
                  </Button>
                )}
                {!item.pinned && (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Destacar ${item.name}`}
                    onClick={() => {
                      pin.mutate({ companionId: item.id, pinned: true });
                    }}
                  >
                    Destacar
                  </Button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="text-muted">Ninguém com esse nome.</p>}
    </section>
  );
}

/**
 * Salão dos Heróis (Fase 14.2A; redesenhado na 14.4C, ADR-080): quem joga com o dono,
 * mesmo quem não usa o app. Herói em destaque, galeria com o nível de parceria (jogos
 * diferentes zerados juntos), números da parceria e os últimos zeramentos juntos.
 * Tudo vem das conclusões do dono e só ele vê.
 */
export function CompanionsPage() {
  const list = useCompanions();
  const overview = useCompanionOverview();
  const [creating, setCreating] = useState(false);
  // Trocar quem está no palco é só desta visita; "Destacar" é que fica guardado.
  const [onStage, setOnStage] = useState<string | null>(null);
  const show = (id: string) => {
    setOnStage(id);
    window.requestAnimationFrame(() => {
      const stage = document.getElementById('heroi-em-destaque');
      stage?.scrollIntoView({ block: 'center', behavior: motionAllowed() ? 'smooth' : 'auto' });
      stage?.focus({ preventScroll: true });
    });
  };
  return (
    <section aria-labelledby="titulo-salao" className="flex flex-col gap-6">
      <header className="flex flex-col gap-3 rounded-2xl border border-border bg-gradient-to-r from-surface-raised to-surface p-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 id="titulo-salao" className="font-display text-3xl sm:text-4xl">
            Salão dos Heróis
          </h1>
          <p className="text-muted">
            Quem joga com você, mesmo quem não usa o app. Só você vê este salão.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <MyCharacterButton />
          <Link
            to="/guarda-roupa"
            className="inline-flex h-10 items-center rounded-lg border border-accent px-4 text-accent hover:bg-accent/10"
          >
            Guarda-roupa
          </Link>
          <Button
            onClick={() => {
              setCreating(true);
            }}
          >
            Novo herói
          </Button>
        </div>
      </header>
      <HeroDialog
        open={creating}
        companion={null}
        onClose={() => {
          setCreating(false);
        }}
      />
      <QueryBlock query={list} label="os heróis">
        {(heroes) => {
          if (heroes.length === 0) {
            return (
              <EmptyState
                title="Nenhum herói ainda"
                description="Cadastre quem joga com você em “Novo herói”, ou registre uma conclusão com um nome em “Com quem”: ele aparece aqui."
              />
            );
          }
          const picked = heroes.find((hero) => hero.id === onStage);
          const featured = picked ?? featuredHero(heroes);
          return (
            <>
              {featured && (
                <Featured key={featured.id} hero={featured} chosen={picked !== undefined} />
              )}
              {overview.data && <Numbers overview={overview.data} />}
              <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)] xl:has-[>:only-child]:grid-cols-1">
                <Gallery heroes={heroes} shownId={featured?.id ?? null} onShow={show} />
                {overview.data && <Recent overview={overview.data} />}
              </div>
            </>
          );
        }}
      </QueryBlock>
    </section>
  );
}
