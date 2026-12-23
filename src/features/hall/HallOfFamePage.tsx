import { Link, useSearchParams } from 'react-router';

import {
  filterHall,
  groupHall,
  HALL_ORDERS,
  hallYears,
  parseHallFilters,
  sortHall,
  type HallFilters,
  type HallOrder,
} from '../../domain/journey/hall-of-fame';
import { familyIndex } from '../../domain/library/platforms';
import { COMPLETION_KINDS, PLAY_MODES } from '../../domain/journey/types';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Select } from '../../shared/ui/Select';
import { Skeleton } from '../../shared/ui/Skeleton';
import { COMPLETION_KIND_LABELS, PLAY_MODE_LABELS } from '../journey/labels';
import { useHallOfFame } from '../journey/use-journey';
import { usePlatforms } from '../library/library-queries';
import { GameHoverPreview } from '../game/GameHoverPreview';
import { HallCard } from './HallCard';
import { HALL_DENSITIES, useHallDensity, type HallDensity } from './hall-density';
import { HallShelf } from './HallShelf';
import { ShelfGrid } from './ShelfItem';

const DENSITY_LABELS: Record<HallDensity, string> = {
  compacta: 'Compacta',
  detalhada: 'Detalhada',
};

/** Linhas espaçadas para caber a prateleira embaixo de cada fileira (o espaço lateral é 1 rem). */
const GRID_CLASSES: Record<HallDensity, string> = {
  compacta: 'grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-x-4 gap-y-14 pb-8',
  detalhada: 'grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-x-4 gap-y-14 pb-8',
};

const ORDER_LABELS: Record<HallOrder, string> = {
  recentes: 'Mais recentes',
  nota: 'Maior nota',
  tempo: 'Mais tempo',
  replays: 'Mais replays',
};

/**
 * Zerados (Fase 5C; completo na 7C): a estante dos jogos concluídos, pela
 * conclusão mais recente, agrupada por ano, com "Sem data" no fim — nada fica
 * escondido. Ordenações, tipo e agrupamento ficam na URL (ADR-049).
 */
export function HallOfFamePage() {
  const hall = useHallOfFame();
  const platforms = usePlatforms();
  const [params, setParams] = useSearchParams();
  const filters = parseHallFilters(params);
  const [density, setDensity] = useHallDensity();

  const setFilter = (key: keyof HallFilters, value: string) => {
    const next = new URLSearchParams(params);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    setParams(next, { replace: true });
  };

  if (hall.isPending) {
    return (
      <div aria-busy="true" aria-label="Carregando os Zerados" className="flex flex-col gap-6">
        <Skeleton className="h-10 w-64" />
        <div className={GRID_CLASSES[density]}>
          <Skeleton className="aspect-[2/3]" />
          <Skeleton className="aspect-[2/3]" />
          <Skeleton className="aspect-[2/3]" />
        </div>
      </div>
    );
  }
  if (hall.isError) {
    return (
      <EmptyState
        title="Não foi possível carregar os Zerados"
        description="Verifique a conexão e tente de novo."
        action={
          <Button variant="secondary" onClick={() => void hall.refetch()}>
            Tentar de novo
          </Button>
        }
      />
    );
  }

  const cards = hall.data;
  const families = familyIndex(platforms.data ?? []);
  const visible = filterHall(cards, filters, families);
  const groups = groupHall(sortHall(visible, filters.ordem), filters.agrupar);
  const usedIds = new Set(cards.flatMap((card) => card.platformIds));
  const usedPlatforms = (platforms.data ?? []).filter(
    (platform) =>
      usedIds.has(platform.id) || [...usedIds].some((id) => families.get(id) === platform.id),
  );
  const filtered = Boolean(filters.ano ?? filters.plataforma ?? filters.modo ?? filters.tipo);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl">Zerados</h1>
        <p className="text-muted">
          {cards.length === 0
            ? 'Os jogos que você zerar ficam aqui, com cada conclusão contada.'
            : cards.length === 1
              ? '1 jogo zerado.'
              : `${String(cards.length)} jogos zerados.`}
        </p>
      </header>

      {cards.length === 0 ? (
        <EmptyState
          title="A estante ainda está vazia"
          description="Conclua um jogo (com a data que lembrar, ou sem data) e ele entra aqui."
          action={
            <Link to="/biblioteca" className="text-accent hover:underline">
              Ir para a biblioteca
            </Link>
          }
        />
      ) : (
        <>
          <HallShelf
            selectedYear={filters.ano}
            onSelect={(year) => {
              setFilter('ano', year);
            }}
          />
          <div role="group" aria-label="Filtros" className="flex flex-wrap items-end gap-4">
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted">Ano</span>
              <Select
                value={filters.ano ?? ''}
                onChange={(event) => {
                  setFilter('ano', event.target.value);
                }}
              >
                <option value="">Todos</option>
                {hallYears(cards).map((year) => (
                  <option key={year} value={String(year)}>
                    {year}
                  </option>
                ))}
              </Select>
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
                {usedPlatforms.map((platform) => (
                  <option key={platform.id} value={platform.id}>
                    {platform.name}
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
                {PLAY_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {PLAY_MODE_LABELS[mode]}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted">Tipo</span>
              <Select
                value={filters.tipo ?? ''}
                onChange={(event) => {
                  setFilter('tipo', event.target.value);
                }}
              >
                <option value="">Todos</option>
                {COMPLETION_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {COMPLETION_KIND_LABELS[kind]}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted">Ordenar</span>
              <Select
                value={filters.ordem ?? 'recentes'}
                onChange={(event) => {
                  setFilter('ordem', event.target.value === 'recentes' ? '' : event.target.value);
                }}
              >
                {HALL_ORDERS.map((order) => (
                  <option key={order} value={order}>
                    {ORDER_LABELS[order]}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted">Agrupar</span>
              <Select
                value={filters.agrupar ?? 'ano'}
                onChange={(event) => {
                  setFilter('agrupar', event.target.value === 'ano' ? '' : event.target.value);
                }}
              >
                <option value="ano">Por ano</option>
                <option value="nenhum">Sem agrupar</option>
              </Select>
            </label>
            <div role="group" aria-label="Exibição" className="flex flex-col gap-1 text-sm">
              <span className="text-muted" aria-hidden="true">
                Exibição
              </span>
              <div className="flex overflow-hidden rounded-lg border border-border-strong">
                {HALL_DENSITIES.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={density === option}
                    onClick={() => {
                      setDensity(option);
                    }}
                    className={`px-3 py-2 ${
                      density === option
                        ? 'bg-accent/15 font-medium text-accent'
                        : 'bg-surface hover:bg-surface-raised'
                    }`}
                  >
                    {DENSITY_LABELS[option]}
                  </button>
                ))}
              </div>
            </div>
            {filtered && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  // Limpa os filtros; ordem e agrupamento são preferência de leitura.
                  const next = new URLSearchParams();
                  if (filters.ordem) next.set('ordem', filters.ordem);
                  if (filters.agrupar) next.set('agrupar', filters.agrupar);
                  setParams(next, { replace: true });
                }}
              >
                Limpar filtros
              </Button>
            )}
          </div>

          {groups.length === 0 ? (
            <EmptyState
              title="Nenhum jogo com esses filtros"
              description="Tente outro ano, plataforma, modo ou tipo."
            />
          ) : (
            groups.map((group) => (
              <section
                key={group.key}
                aria-labelledby={`hall-${group.key}`}
                className="flex flex-col gap-4"
              >
                <h2
                  id={`hall-${group.key}`}
                  className={group.key === 'todos' ? 'sr-only' : 'font-display text-2xl'}
                >
                  {group.label}
                  <span className="ml-2 text-base text-muted">
                    {group.cards.length === 1 ? '1 jogo' : `${String(group.cards.length)} jogos`}
                  </span>
                </h2>
                {group.key === 'sem-data' && (
                  <p className="-mt-2 text-sm text-muted">
                    Conclusões registradas como "não lembro". Dá para detalhar a data quando quiser.
                  </p>
                )}
                <ShelfGrid className={GRID_CLASSES[density]}>
                  {group.cards.map((card) => (
                    <li key={card.userGameId} className="relative">
                      <GameHoverPreview userGameId={card.userGameId}>
                        <HallCard card={card} density={density} />
                      </GameHoverPreview>
                    </li>
                  ))}
                </ShelfGrid>
              </section>
            ))
          )}
        </>
      )}
    </div>
  );
}
