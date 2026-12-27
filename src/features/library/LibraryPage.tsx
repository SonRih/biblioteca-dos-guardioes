import { dueToday, usePriceRefresh } from '../prices/use-prices';
import { useUserClock } from '../journey/use-journey';
import { useId, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import {
  LIBRARY_SORTS,
  applyNonStatusFilters,
  countByPlatform,
  countByStatus,
  filterAndSort,
  findOwnedByTitle,
  parseLibraryFilters,
  type LibraryFilters,
  type LibraryItem,
  type LibrarySort,
} from '../../domain/library/library';
import { familyIndex, platformFilterOptions } from '../../domain/library/platforms';
import { USER_GAME_STATUSES } from '../../domain/library/types';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { FilterToggle } from '../../shared/ui/FilterToggle';
import { Input } from '../../shared/ui/Input';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Select } from '../../shared/ui/Select';
import { Skeleton } from '../../shared/ui/Skeleton';
import estante from '../../shared/arte/estante.webp';
import { useWindow } from '../../shared/use-window';
import { BatchChange } from './components/BatchChange';
import { BatchList } from './components/BatchList';
import { BatchVisibilityDialog } from './components/BatchVisibility';
import { GameCard, GameRow, type Selection } from './components/GameCard';
import { PlayingNow } from './components/PlayingNow';
import { ImportVisibilityNotice } from './components/ImportVisibilityNotice';
import { SavedFilters } from './components/SavedFilters';
import { STATUS_LABELS, TRACKING_LABELS } from './labels';
import { useGenres, usePlatforms } from './library-queries';
import { useMyLibrary } from './use-library';
import { GameHoverPreview } from '../game/GameHoverPreview';
import { usePricedGameIds } from '../purchases/use-purchases';
import { useCollections } from '../collections/use-collections';
import { ManualGamesNotice } from '../integrations/ManualGamesNotice';
import { useImportOverview } from '../integrations/use-import-overview';

const SORT_LABELS: Record<LibrarySort, string> = {
  titulo: 'Título (A–Z)',
  adicionado: 'Adicionados recentemente',
  conclusao: 'Concluídos recentemente',
  atividade: 'Última atividade',
  tempo: 'Tempo jogado',
  nota: 'Nota',
};

const VIEW_OPTIONS = [
  { value: 'grade', label: 'Grade', icon: 'M3 3h6v6H3zM11 3h6v6h-6zM3 11h6v6H3zM11 11h6v6h-6z' },
  {
    value: 'compacta',
    label: 'Capas pequenas',
    icon: 'M2 2h4.500v4.500H2zM7.750 2h4.500v4.500h-4.500zM13.500 2H18v4.500h-4.500zM2 7.750h4.500v4.500H2zM7.750 7.750h4.500v4.500h-4.500zM13.500 7.750H18v4.500h-4.500zM2 13.500h4.500V18H2zM7.750 13.500h4.500V18h-4.500zM13.500 13.500H18V18h-4.500z',
  },
  { value: 'lista', label: 'Lista', icon: 'M3 4h14v2.5H3zM3 8.75h14v2.5H3zM3 13.5h14V16H3z' },
] as const;

const DEFAULTS: Partial<Record<keyof LibraryFilters, string>> = {
  ordem: 'titulo',
  ver: 'grade',
};

function AddGameLink({ className }: { className?: string }) {
  return (
    <Link
      to="/biblioteca/adicionar"
      className={cn(
        'inline-flex h-10 items-center rounded-md bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover',
        className,
      )}
    >
      Adicionar jogo
    </Link>
  );
}

/**
 * Biblioteca (doc 03): grade de capas por padrão, lista opcional. Filtros,
 * busca, ordem e visualização vivem na URL (dá para voltar e compartilhar o
 * link com você mesmo).
 */
export function LibraryPage() {
  const [params, setParams] = useSearchParams();
  const filters = parseLibraryFilters(params);
  const library = useMyLibrary();
  const platforms = usePlatforms();
  const genres = useGenres();
  const collections = useCollections();
  const importOverview = useImportOverview();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [batchOpen, setBatchOpen] = useState(false);
  // Dados de loja (publisher, preço) dos jogos novos, uma vez por dia (23/12).
  const { today } = useUserClock();
  const [storeDataDue] = useState(() => dueToday('bdg:dados-de-loja', today));
  usePriceRefresh('library', storeDataDue);
  usePriceRefresh('franchises', storeDataDue);

  const setFilter = (key: keyof LibraryFilters, value: string | undefined) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (!value || DEFAULTS[key] === value) {
          next.delete(key);
        } else {
          next.set(key, value);
        }
        return next;
      },
      { replace: true },
    );
  };

  const items = useMemo(() => library.data ?? [], [library.data]);
  const members = useMemo(() => {
    const chosen = (collections.data ?? []).find((item) => item.id === filters.lista);
    return chosen ? new Set(chosen.userGameIds) : undefined;
  }, [collections.data, filters.lista]);
  const priced = usePricedGameIds(Boolean(filters.preco)).data;
  const families = useMemo(() => familyIndex(platforms.data ?? []), [platforms.data]);
  const scoped = useMemo(
    () => applyNonStatusFilters(items, filters, members, priced, families),
    [items, filters, members, priced, families],
  );
  const counts = useMemo(() => countByStatus(scoped), [scoped]);
  const visible = useMemo(
    () => filterAndSort(items, filters, members, priced, families),
    [items, filters, members, priced, families],
  );
  // Janela (14.3C): 1.500 capas de uma vez travam a primeira tela; mostra 120 e cresce na rolagem.
  const {
    count: windowCount,
    hasMore,
    more: showMore,
    watchEnd,
  } = useWindow(visible.length, LIBRARY_WINDOW, params.toString());
  const shown = visible.slice(0, windowCount);
  const platformNames = useMemo(
    () => new Map((platforms.data ?? []).map((platform) => [platform.id, platform.name])),
    [platforms.data],
  );
  const usedPlatformIds = useMemo(
    () => new Set(items.flatMap((item) => item.platformIds)),
    [items],
  );
  const platformCounts = useMemo(() => countByPlatform(items, families), [items, families]);
  const selectionFor = (id: string): Selection | undefined =>
    selecting
      ? {
          checked: selected.has(id),
          onToggle: () => {
            setSelected((current) => {
              const next = new Set(current);
              if (!next.delete(id)) next.add(id);
              return next;
            });
          },
        }
      : undefined;
  // Só o que a Biblioteca entende como filtro: parâmetro de fora na URL não conta.
  const hasFilters = Object.entries(filters).some(
    ([key, value]) => key !== 'ordem' && key !== 'ver' && Boolean(value),
  );

  // A busca responde também "tenho esse jogo?" (11C): se ele existe fora dos filtros, avisa.
  const hidden = useMemo(
    () =>
      visible.length === 0 && filters.q && filters.q.trim().length >= 2
        ? findOwnedByTitle(items, filters.q)
        : [],
    [visible.length, items, filters.q],
  );
  const filtersId = useId();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilters: { key: keyof LibraryFilters; label: string }[] = [
    filters.plataforma && {
      key: 'plataforma' as const,
      label: platformNames.get(filters.plataforma) ?? 'Plataforma',
    },
    filters.genero && {
      key: 'genero' as const,
      label: genres.data?.find((genre) => genre.id === filters.genero)?.name ?? 'Gênero',
    },
    filters.modo && { key: 'modo' as const, label: TRACKING_LABELS[filters.modo].label },
    filters.lista && {
      key: 'lista' as const,
      label: collections.data?.find((item) => item.id === filters.lista)?.name ?? 'Lista',
    },
    filters.favoritos && { key: 'favoritos' as const, label: 'Favoritos' },
    filters.preco && { key: 'preco' as const, label: 'Sem preço' },
  ].filter((item) => typeof item === 'object');

  const clearFilters = () => {
    setParams(
      (current) => {
        const next = new URLSearchParams();
        for (const key of ['ordem', 'ver']) {
          const value = current.get(key);
          if (value) next.set(key, value);
        }
        return next;
      },
      { replace: true },
    );
  };
  const applySaved = (query: string) => {
    setParams((current) => {
      const next = new URLSearchParams(query);
      const view = current.get('ver');
      if (view) next.set('ver', view);
      return next;
    });
  };
  const finishBatch = () => {
    setBatchOpen(false);
    setSelecting(false);
    setSelected(new Set());
  };

  return (
    <section aria-labelledby="titulo-biblioteca" className="flex flex-col gap-6">
      <PageHeader id="titulo-biblioteca" title="Biblioteca">
        <Link to="/revisar" className="text-sm text-muted hover:text-text tap">
          Revisar importados
        </Link>
        <Link to="/configuracoes/importar" className="text-sm text-muted hover:text-text tap">
          Importar jogos
        </Link>
        <AddGameLink />
      </PageHeader>

      <div className="flex flex-wrap gap-2 empty:hidden *:grow">
        <ImportVisibilityNotice />
        <ManualGamesNotice />
        {importOverview.pending > 0 && (
          <p
            role="note"
            className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm"
          >
            <span>
              <strong>{String(importOverview.pending)}</strong>{' '}
              {importOverview.pending === 1 ? 'jogo esperando' : 'jogos esperando'} sua revisão.
            </span>
            <Link to="/configuracoes/importar" className="text-accent hover:underline tap">
              Revisar agora
            </Link>
          </p>
        )}
      </div>

      {library.isPending ? (
        <div
          aria-busy="true"
          aria-label="Carregando a biblioteca"
          className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] sm:gap-4"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton
              key={index}
              className="aspect-[2/3] rounded-tl-[20px] rounded-br-[20px] rounded-tr-[4px] rounded-bl-[4px]"
            />
          ))}
        </div>
      ) : library.isError ? (
        <EmptyState
          title="Não foi possível carregar sua biblioteca"
          description="Seus jogos estão seguros. Verifique a conexão e tente de novo."
          action={
            <Button variant="secondary" onClick={() => void library.refetch()}>
              Tentar de novo
            </Button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          art={estante}
          title="Sua estante está esperando"
          description="Comece pelo jogo que você está jogando agora, ou pelo último que zerou. Dá para cadastrar à mão o que não estiver no catálogo."
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <AddGameLink />
              <Link to="/configuracoes/importar" className="text-sm text-accent hover:underline">
                Ou traga sua biblioteca da Steam, Playnite ou planilha
              </Link>
            </div>
          }
        />
      ) : (
        <>
          {!hasFilters && !selecting && <PlayingNow items={items} />}
          {/* Busca, filtros, ordem e visualização numa linha: os jogos aparecem logo (24/12). */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-3">
              <Input
                type="search"
                aria-label="Buscar na biblioteca"
                autoComplete="off"
                value={params.get('q') ?? ''}
                placeholder="Buscar ou conferir se você já tem"
                className="min-w-0 basis-full sm:flex-1 sm:basis-64"
                onChange={(event) => {
                  setFilter('q', event.target.value);
                }}
              />
              <FilterToggle
                open={filtersOpen}
                count={activeFilters.length}
                controls={filtersId}
                onToggle={() => {
                  setFiltersOpen((value) => !value);
                }}
              />
              <Select
                aria-label="Ordenar por"
                value={filters.ordem}
                className="!w-auto min-w-16 flex-1 max-sm:px-2 sm:flex-none"
                onChange={(event) => {
                  setFilter('ordem', event.target.value);
                }}
              >
                {LIBRARY_SORTS.map((sort) => (
                  <option key={sort} value={sort}>
                    {SORT_LABELS[sort]}
                  </option>
                ))}
              </Select>
              <ViewSwitch
                value={filters.ver}
                onChange={(value) => {
                  setFilter('ver', value);
                }}
              />
              <button
                type="button"
                aria-label="Selecionar jogos"
                title="Selecionar jogos"
                aria-pressed={selecting}
                onClick={() => {
                  setSelecting(!selecting);
                  setSelected(new Set());
                }}
                className={cn(
                  'grid size-10 shrink-0 place-items-center rounded-lg border transition-colors',
                  selecting
                    ? 'border-accent bg-accent/15 text-accent'
                    : 'border-border-strong text-muted hover:text-text',
                )}
              >
                <svg
                  viewBox="0 0 20 20"
                  aria-hidden="true"
                  className="size-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M16.5 10v5.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1H12M7 9.5l3 3 7-8" />
                </svg>
              </button>
            </div>

            <div
              id={filtersId}
              className={cn(
                'flex-col gap-4 rounded-xl border border-border bg-surface p-4',
                filtersOpen ? 'flex' : 'hidden',
              )}
            >
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="flex flex-col gap-1 text-sm">
                  <span className="text-muted">Plataforma</span>
                  <Select
                    value={filters.plataforma ?? ''}
                    onChange={(event) => {
                      setFilter('plataforma', event.target.value);
                    }}
                  >
                    <option value="">Todas</option>
                    {platformFilterOptions(platforms.data ?? [], usedPlatformIds).map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.indent ? '— ' : ''}
                        {option.label} ({String(platformCounts.get(option.id) ?? 0)})
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  <span className="text-muted">Gênero</span>
                  <Select
                    value={filters.genero ?? ''}
                    onChange={(event) => {
                      setFilter('genero', event.target.value);
                    }}
                  >
                    <option value="">Todos</option>
                    {(genres.data ?? []).map((genre) => (
                      <option key={genre.id} value={genre.id}>
                        {genre.name}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  <span className="text-muted">Modo</span>
                  <Select
                    value={filters.modo ?? ''}
                    onChange={(event) => {
                      setFilter('modo', event.target.value);
                    }}
                  >
                    <option value="">Todos</option>
                    <option value="STORY">{TRACKING_LABELS.STORY.label}</option>
                    <option value="OPEN_ENDED">{TRACKING_LABELS.OPEN_ENDED.label}</option>
                  </Select>
                </label>
                {(collections.data ?? []).length > 0 && (
                  <label className="flex flex-col gap-1 text-sm">
                    <span className="text-muted">Lista</span>
                    <Select
                      value={filters.lista ?? ''}
                      onChange={(event) => {
                        setFilter('lista', event.target.value);
                      }}
                    >
                      <option value="">Todas</option>
                      {(collections.data ?? []).map((collection) => (
                        <option key={collection.id} value={collection.id}>
                          {collection.name}
                        </option>
                      ))}
                    </Select>
                  </label>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-accent"
                    checked={Boolean(filters.favoritos)}
                    onChange={(event) => {
                      setFilter('favoritos', event.target.checked ? '1' : undefined);
                    }}
                  />
                  Só favoritos
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-accent"
                    checked={Boolean(filters.preco)}
                    onChange={(event) => {
                      setFilter('preco', event.target.checked ? 'sem' : undefined);
                    }}
                  />
                  Sem preço informado
                </label>
              </div>
            </div>

            <nav
              aria-label="Filtrar por status"
              className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
            >
              <StatusChip
                label="Todos"
                count={scoped.length}
                active={!filters.status}
                onClick={() => {
                  setFilter('status', undefined);
                }}
              />
              {USER_GAME_STATUSES.map((status) => (
                <StatusChip
                  key={status}
                  label={STATUS_LABELS[status]}
                  count={counts[status]}
                  active={filters.status === status}
                  onClick={() => {
                    setFilter('status', filters.status === status ? undefined : status);
                  }}
                />
              ))}
            </nav>

            <div className="flex flex-wrap items-center gap-2 empty:hidden">
              {hasFilters && (
                <ul aria-label="Filtros ativos" className="flex flex-wrap items-center gap-2">
                  {activeFilters.map((item) => (
                    <li key={item.key}>
                      <button
                        type="button"
                        aria-label={`Tirar o filtro ${item.label}`}
                        onClick={() => {
                          setFilter(item.key, undefined);
                        }}
                        className="flex items-center gap-1.5 rounded-full bg-accent/15 py-1 pl-3 pr-2.5 text-sm text-accent hover:bg-accent/25"
                      >
                        {item.label}
                        <span aria-hidden="true">×</span>
                      </button>
                    </li>
                  ))}
                  <li>
                    <Button size="sm" variant="ghost" onClick={clearFilters}>
                      Limpar filtros
                    </Button>
                  </li>
                </ul>
              )}
              <SavedFilters params={params} hasFilters={hasFilters} onApply={applySaved} />
            </div>
          </div>

          <p className="sr-only" aria-live="polite">
            {visible.length === 1 ? '1 jogo' : `${String(visible.length)} jogos`}
          </p>

          {/* Selecionando, a barra acompanha a rolagem: a ação fica à mão no fim de uma lista longa. */}
          {selecting && (
            <div className="sticky bottom-[calc(0.75rem+var(--dock))] z-20 order-last flex flex-wrap items-center gap-3 rounded-xl border border-border-strong bg-surface-raised p-3 shadow-xl">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setSelecting(false);
                  setSelected(new Set());
                }}
              >
                Cancelar seleção
              </Button>
              <span aria-live="polite" className="text-sm text-muted">
                {String(selected.size)} {selected.size === 1 ? 'selecionado' : 'selecionados'}
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSelected(new Set(visible.map((item) => item.userGameId)));
                }}
              >
                Selecionar todos os {String(visible.length)} do filtro
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={selected.size === 0}
                onClick={() => {
                  setBatchOpen(true);
                }}
              >
                Mudar visibilidade
              </Button>
              <BatchChange
                items={items.filter((item) => selected.has(item.userGameId))}
                onDone={finishBatch}
              />
              <BatchList ids={[...selected]} onDone={finishBatch} />
            </div>
          )}
          <BatchVisibilityDialog
            ids={[...selected]}
            open={batchOpen}
            onClose={() => {
              setBatchOpen(false);
            }}
            onDone={finishBatch}
          />

          {visible.length === 0 ? (
            <NothingFound
              term={filters.q ?? ''}
              hidden={hidden}
              onClear={clearFilters}
              onOnlySearch={() => {
                setParams({ q: filters.q ?? '' }, { replace: true });
              }}
            />
          ) : filters.ver !== 'lista' ? (
            <ul
              className={cn(
                'grid',
                filters.ver === 'compacta'
                  ? 'grid-cols-3 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(6.500rem,1fr))] sm:gap-2.5'
                  : 'grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] sm:gap-4',
              )}
            >
              {shown.map((item) => (
                <li key={item.userGameId}>
                  <GameHoverPreview userGameId={item.userGameId}>
                    <GameCard
                      item={item}
                      compact={filters.ver === 'compacta'}
                      onHold={
                        selecting
                          ? undefined
                          : () => {
                              setSelecting(true);
                              setSelected(new Set([item.userGameId]));
                            }
                      }
                      selection={selectionFor(item.userGameId)}
                      stores={item.platformIds
                        .map((id) => platformNames.get(id))
                        .filter((name): name is string => Boolean(name))}
                    />
                  </GameHoverPreview>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="divide-y divide-border rounded-xl border border-border px-4">
              {shown.map((item) => (
                <GameRow
                  key={item.userGameId}
                  item={item}
                  selection={selectionFor(item.userGameId)}
                  platformNames={item.platformIds
                    .map((id) => platformNames.get(id))
                    .filter(Boolean)
                    .join(', ')}
                />
              ))}
            </ul>
          )}
          {hasMore && (
            <div ref={watchEnd} className="flex flex-col items-center gap-2 py-4">
              <p className="text-sm text-muted">
                Mostrando {String(windowCount)} de {String(visible.length)} jogos.
              </p>
              <Button variant="secondary" size="sm" onClick={showMore}>
                Mostrar mais {String(Math.min(LIBRARY_WINDOW, visible.length - windowCount))}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** Grade ou lista: dois ícones, com o nome para quem usa leitor de tela. */
function ViewSwitch({
  value,
  onChange,
}: {
  value: LibraryFilters['ver'];
  onChange: (value: LibraryFilters['ver']) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Visualização"
      className="flex h-10 shrink-0 items-center gap-0.5 rounded-lg border border-border-strong p-0.5"
    >
      {VIEW_OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-label={option.label}
          title={option.label}
          aria-pressed={value === option.value}
          onClick={() => {
            onChange(option.value);
          }}
          className={cn(
            'grid h-full w-9 place-items-center rounded-md transition-colors',
            value === option.value ? 'bg-accent text-on-accent' : 'text-muted hover:text-text',
          )}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4" fill="currentColor">
            <path d={option.icon} />
          </svg>
        </button>
      ))}
    </div>
  );
}

/** Busca sem resultado: diz se o jogo existe fora dos filtros ou se você não tem. */
function NothingFound({
  term,
  hidden,
  onClear,
  onOnlySearch,
}: {
  term: string;
  hidden: LibraryItem[];
  onClear: () => void;
  onOnlySearch: () => void;
}) {
  const first = hidden[0];
  if (first) {
    return (
      <EmptyState
        title={
          hidden.length === 1
            ? `Você tem ${first.title}`
            : `Você tem ${String(hidden.length)} jogos com “${term}”`
        }
        description="Os outros filtros estão escondendo o resultado."
        action={<Button onClick={onOnlySearch}>Mostrar só pela busca</Button>}
      />
    );
  }
  const encoded = encodeURIComponent(term);
  return (
    <EmptyState
      title={term ? `Você não tem “${term}”` : 'Nenhum jogo com esses filtros'}
      description={
        term
          ? 'Nada com esse nome na sua biblioteca.'
          : 'Tente outro filtro, ou limpe tudo para ver a estante inteira.'
      }
      action={
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-3">
          <Button variant="secondary" onClick={onClear}>
            Ver a estante inteira
          </Button>
          {term && (
            <>
              <Link
                to={`/biblioteca/adicionar?q=${encoded}`}
                className="text-sm text-accent hover:underline"
              >
                Adicionar "{term}"
              </Link>
              <Link
                to={`/wishlist/adicionar?q=${encoded}`}
                className="text-sm text-accent hover:underline"
              >
                Pôr na wishlist
              </Link>
            </>
          )}
        </div>
      }
    />
  );
}

/** Quantos jogos a Biblioteca desenha por vez (14.3C). */
const LIBRARY_WINDOW = 120;

function StatusChip({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-sm transition-colors',
        active
          ? 'border-accent bg-accent/15 text-text'
          : 'border-border-strong text-muted hover:text-text',
      )}
    >
      {label} <span className="tabular-nums text-muted">{count}</span>
    </button>
  );
}
