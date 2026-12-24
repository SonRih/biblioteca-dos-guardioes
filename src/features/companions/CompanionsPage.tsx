import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import {
  companionKey,
  companionLabel,
  type Companion,
  type CompanionOverview,
} from '../../domain/companions/types';
import { formatDuration, formatLocalDate, formatPartialDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Input } from '../../shared/ui/Input';
import { Select } from '../../shared/ui/Select';
import { QueryBlock } from '../stats/parts';
import { CompanionPortrait } from './CompanionAvatar';
import { HeroDialog } from './HeroDialog';
import { PartnershipMeter } from './PartnershipMeter';
import { FriendshipBanner } from './FriendshipBanner';
import { useCompanionActions, useCompanionOverview, useCompanions } from './use-companions';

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

/**
 * O destaque é automático (pedido do dono, 23/12): quem tem mais jogos zerados juntos, no total;
 * empate decide por conclusões e pelos últimos 12 meses. Fixar outro continua possível.
 */
function featuredHero(items: Companion[]): Companion | null {
  const pinned = items.find((item) => item.pinned);
  if (pinned) return pinned;
  const candidates = items.filter((item) => item.gamesCount > 0);
  return (
    [...candidates].sort(
      (a, b) =>
        b.gamesCount - a.gamesCount ||
        b.completionsCount - a.completionsCount ||
        b.gamesLast12m - a.gamesLast12m,
    )[0] ?? null
  );
}

function Featured({ hero }: { hero: Companion }) {
  const { pin } = useCompanionActions();
  return (
    <section
      aria-label="Herói em destaque"
      className="relative isolate overflow-hidden rounded-2xl border border-accent/50 bg-surface p-5 sm:p-6"
    >
      {/* Banner da amizade: evolui com o nível de parceria (23/12). */}
      <FriendshipBanner games={hero.gamesCount} />
      <span className="relative mb-3 inline-flex items-center gap-1 rounded-full bg-accent/20 px-3 py-1 text-xs font-medium text-accent">
        <span aria-hidden="true">★</span> {hero.pinned ? 'Destaque escolhido' : 'Mais jogos juntos'}
      </span>
      <div className="relative flex flex-col items-center gap-6 text-center sm:flex-row sm:text-left">
        {/* O retrato em destaque, como no "Hall dos Parceiros" (foco na imagem). */}
        <CompanionPortrait
          companion={hero}
          className="w-40 shrink-0 rounded-2xl shadow-2xl ring-2 ring-accent/60 sm:w-48"
        />
        <div className="flex min-w-0 flex-1 flex-col items-center gap-3 sm:items-start">
          <div>
            <h2 className="font-display text-3xl leading-tight">{hero.name}</h2>
            {hero.nickname && <p className="text-muted">“{hero.nickname}”</p>}
            {hero.note && <p className="mt-1">{hero.note}</p>}
          </div>
          <PartnershipMeter games={hero.gamesCount} />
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
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/companheiros/${hero.id}`}
              className="inline-flex items-center rounded-lg border border-accent px-4 py-2 text-sm font-medium text-accent hover:bg-accent/10"
            >
              Ver história
            </Link>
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

function Gallery({ heroes }: { heroes: Companion[] }) {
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
        className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-4"
      >
        {shown.map((item) => (
          <li
            key={item.id}
            className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-surface transition-colors hover:border-accent ${
              item.pinned
                ? 'border-accent shadow-[0_0_0_1px] shadow-accent/40'
                : 'border-border-strong'
            }`}
          >
            <div className="relative">
              <CompanionPortrait companion={item} />
              {item.pinned && (
                <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-xs font-medium text-accent">
                  ★ Destaque
                </span>
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-background/95 to-transparent"
              />
              {/* Número de jogos juntos em destaque sobre o retrato (estilo "Hall dos Parceiros"). */}
              <span className="absolute bottom-10 left-3 font-display text-4xl text-accent drop-shadow">
                {item.gamesCount}
                <span className="sr-only"> jogos zerados juntos</span>
              </span>
              <p className="absolute inset-x-3 bottom-2 truncate font-display text-xl text-white drop-shadow">
                {/* O card inteiro abre a história do herói (link esticado). */}
                <Link
                  to={`/companheiros/${item.id}`}
                  className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
                >
                  {companionLabel(item)}
                </Link>
              </p>
            </div>
            <div className="flex flex-1 flex-col gap-2 p-3">
              <PartnershipMeter games={item.gamesCount} compact />
              <dl className="grid grid-cols-2 gap-1 text-xs">
                <div>
                  <dt className="text-muted">Jogos juntos</dt>
                  <dd className="font-display text-lg">{item.gamesCount}</dd>
                </div>
                <div>
                  <dt className="text-muted">Conclusões</dt>
                  <dd className="font-display text-lg">{item.completionsCount}</dd>
                </div>
              </dl>
              <p className="text-xs text-muted">
                {item.gamesCount === 0
                  ? 'Ainda sem jogos zerados juntos'
                  : `${plural(item.gamesCount, 'jogo', 'jogos')} · ${plural(item.completionsCount, 'conclusão', 'conclusões')}`}
                {item.lastCompletedOn && ` · último em ${formatLocalDate(item.lastCompletedOn)}`}
              </p>
              {item.linkedUsername && (
                <span className="self-start rounded-full border border-border-strong px-2 py-0.5 text-xs text-muted">
                  no app · @{item.linkedUsername}
                </span>
              )}
              {!item.pinned && (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Destacar ${item.name}`}
                  className="relative z-10 mt-auto self-start"
                  onClick={() => {
                    pin.mutate({ companionId: item.id, pinned: true });
                  }}
                >
                  Destacar
                </Button>
              )}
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
  return (
    <section aria-labelledby="titulo-salao" className="flex flex-col gap-6">
      <header className="flex flex-col gap-3 rounded-2xl border border-border bg-gradient-to-r from-surface-raised to-surface p-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 id="titulo-salao" className="font-display text-3xl">
            Salão dos Heróis
          </h1>
          <p className="text-muted">
            Quem joga com você, mesmo quem não usa o app. Só você vê este salão.
          </p>
        </div>
        <Button
          onClick={() => {
            setCreating(true);
          }}
        >
          Novo herói
        </Button>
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
          const featured = featuredHero(heroes);
          return (
            <>
              {featured && <Featured hero={featured} />}
              {overview.data && <Numbers overview={overview.data} />}
              <Gallery heroes={heroes} />
              {overview.data && <Recent overview={overview.data} />}
            </>
          );
        }}
      </QueryBlock>
    </section>
  );
}
