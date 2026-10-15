import { Link, useSearchParams } from 'react-router';

import {
  filterHall,
  groupHallByYear,
  hallYears,
  parseHallFilters,
  type HallFilters,
} from '../../domain/journey/hall-of-fame';
import { PLAY_MODES } from '../../domain/journey/types';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Select } from '../../shared/ui/Select';
import { Skeleton } from '../../shared/ui/Skeleton';
import { PLAY_MODE_LABELS } from '../journey/labels';
import { useHallOfFame } from '../journey/use-journey';
import { usePlatforms } from '../library/library-queries';
import { HallCard } from './HallCard';

/**
 * Hall da Fama (Fase 5C): a estante dos jogos concluídos, pela conclusão mais
 * recente, agrupada por ano, com "Sem data" no fim — nada fica escondido.
 */
export function HallOfFamePage() {
  const hall = useHallOfFame();
  const platforms = usePlatforms();
  const [params, setParams] = useSearchParams();
  const filters = parseHallFilters(params);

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
      <div aria-busy="true" aria-label="Carregando o Hall da Fama" className="flex flex-col gap-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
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
        title="Não foi possível carregar o Hall da Fama"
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
  const visible = filterHall(cards, filters);
  const groups = groupHallByYear(visible);
  const usedPlatforms = (platforms.data ?? []).filter((platform) =>
    cards.some((card) => card.platformIds.includes(platform.id)),
  );
  const filtered = Boolean(filters.ano ?? filters.plataforma ?? filters.modo);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl">Hall da Fama</h1>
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
            {filtered && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setParams({}, { replace: true });
                }}
              >
                Limpar filtros
              </Button>
            )}
          </div>

          {groups.length === 0 ? (
            <EmptyState
              title="Nenhum jogo com esses filtros"
              description="Tente outro ano, plataforma ou modo."
            />
          ) : (
            groups.map((group) => (
              <section
                key={group.key}
                aria-labelledby={`hall-${group.key}`}
                className="flex flex-col gap-4"
              >
                <h2 id={`hall-${group.key}`} className="font-display text-2xl">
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
                <ul className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                  {group.cards.map((card) => (
                    <li key={card.userGameId}>
                      <HallCard card={card} />
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </>
      )}
    </div>
  );
}
