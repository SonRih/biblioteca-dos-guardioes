import { dueToday, usePriceRefresh } from '../prices/use-prices';
import { useUserClock } from '../journey/use-journey';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import {
  LIBRARY_SORTS,
  applyNonStatusFilters,
  countByPlatform,
  countByStatus,
  filterAndSort,
  parseLibraryFilters,
  type LibraryFilters,
  type LibrarySort,
} from '../../domain/library/library';
import { familyIndex, platformFilterOptions } from '../../domain/library/platforms';
import { USER_GAME_STATUSES } from '../../domain/library/types';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Input } from '../../shared/ui/Input';
import { SegmentedControl } from '../../shared/ui/SegmentedControl';
import { Select } from '../../shared/ui/Select';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useWindow } from '../../shared/use-window';
import { BatchList } from './components/BatchList';
import { BatchVisibilityDialog } from './components/BatchVisibility';
import { GameCard, GameRow, type Selection } from './components/GameCard';
import { ImportVisibilityNotice } from './components/ImportVisibilityNotice';
import { SavedFilters } from './components/SavedFilters';
import { OwnershipSearch } from './components/OwnershipSearch';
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
  { value: 'grade', label: 'Grade' },
  { value: 'lista', label: 'Lista' },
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
  const hasFilters = [...params.keys()].some((key) => key !== 'ordem' && key !== 'ver');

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="titulo-biblioteca" className="font-display text-3xl">
          Biblioteca
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/revisar" className="text-sm text-muted hover:text-text">
            Revisar importados
          </Link>
          <Link to="/configuracoes/importar" className="text-sm text-muted hover:text-text">
            Importar jogos
          </Link>
          <AddGameLink />
        </div>
      </div>

      <ImportVisibilityNotice />

      <ManualGamesNotice />

      {importOverview.pending > 0 && (
        <p
          role="note"
          className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface p-3 text-sm"
        >
          <span>
            <strong>{String(importOverview.pending)}</strong>{' '}
            {importOverview.pending === 1 ? 'jogo esperando' : 'jogos esperando'} sua revisão.
          </span>
          <Link to="/configuracoes/importar" className="text-accent hover:underline">
            Revisar agora
          </Link>
        </p>
      )}

      {library.isPending ? (
        <div
          aria-busy="true"
          aria-label="Carregando a biblioteca"
          className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-4"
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
          <OwnershipSearch items={items} platformNames={platformNames} />

          <nav aria-label="Filtrar por status" className="flex flex-wrap gap-2">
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

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted">Buscar na biblioteca</span>
              <Input
                type="search"
                value={params.get('q') ?? ''}
                placeholder="Título do jogo"
                onChange={(event) => {
                  setFilter('q', event.target.value);
                }}
              />
            </label>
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
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted">Ordenar por</span>
              <Select
                value={filters.ordem}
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
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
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
              {hasFilters && (
                <Button size="sm" variant="ghost" onClick={clearFilters}>
                  Limpar filtros
                </Button>
              )}
            </div>
            <SegmentedControl
              label="Visualização"
              options={VIEW_OPTIONS}
              value={filters.ver}
              onChange={(value) => {
                setFilter('ver', value);
              }}
            />
          </div>

          <SavedFilters params={params} hasFilters={hasFilters} onApply={applySaved} />

          <p className="sr-only" aria-live="polite">
            {visible.length === 1 ? '1 jogo' : `${String(visible.length)} jogos`}
          </p>

          {/* Selecionando, a barra acompanha a rolagem: a ação fica à mão no fim de uma lista longa. */}
          <div
            className={cn(
              'flex flex-wrap items-center gap-3',
              selecting &&
                'sticky bottom-3 z-20 order-last rounded-xl border border-border-strong bg-surface-raised p-3 shadow-xl',
            )}
          >
            <Button
              size="sm"
              variant={selecting ? 'secondary' : 'ghost'}
              aria-pressed={selecting}
              onClick={() => {
                setSelecting(!selecting);
                setSelected(new Set());
              }}
            >
              {selecting ? 'Cancelar seleção' : 'Selecionar jogos'}
            </Button>
            {selecting && (
              <>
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
                  disabled={selected.size === 0}
                  onClick={() => {
                    setBatchOpen(true);
                  }}
                >
                  Mudar visibilidade
                </Button>
                <BatchList ids={[...selected]} onDone={finishBatch} />
              </>
            )}
          </div>
          <BatchVisibilityDialog
            ids={[...selected]}
            open={batchOpen}
            onClose={() => {
              setBatchOpen(false);
            }}
            onDone={finishBatch}
          />

          {visible.length === 0 ? (
            <EmptyState
              title="Nenhum jogo com esses filtros"
              description={
                filters.q
                  ? `"${filters.q}" não apareceu na sua biblioteca com os filtros de agora.`
                  : 'Tente outro filtro, ou limpe tudo para ver a estante inteira.'
              }
              action={
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Button variant="secondary" onClick={clearFilters}>
                    Ver a estante inteira
                  </Button>
                  {filters.q && (
                    <Link
                      to={`/biblioteca/adicionar?q=${encodeURIComponent(filters.q)}`}
                      className="text-sm text-accent hover:underline"
                    >
                      Adicionar "{filters.q}"
                    </Link>
                  )}
                </div>
              }
            />
          ) : filters.ver === 'grade' ? (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-4">
              {shown.map((item) => (
                <li key={item.userGameId}>
                  <GameHoverPreview userGameId={item.userGameId}>
                    <GameCard
                      item={item}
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
        'rounded-full border px-3 py-1 text-sm transition-colors',
        active
          ? 'border-accent bg-accent/15 text-text'
          : 'border-border-strong text-muted hover:text-text',
      )}
    >
      {label} <span className="tabular-nums text-muted">{count}</span>
    </button>
  );
}
