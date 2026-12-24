import { useId, useState } from 'react';

import { TRACKING_MODES, USER_GAME_STATUSES } from '../../domain/library/types';
import type { StatsFilters } from '../../domain/stats/filters';
import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { FilterToggle } from '../../shared/ui/FilterToggle';
import { Input } from '../../shared/ui/Input';
import { Select } from '../../shared/ui/Select';
import { STATUS_LABELS, TRACKING_LABELS } from '../library/labels';
import { useGenres, usePlatforms } from '../library/library-queries';
import { PlatformOptions } from '../library/components/PlatformOptions';

interface StatsFiltersBarProps {
  filters: StatsFilters;
  today: string;
  onChange: (changes: Partial<StatsFilters>) => void;
}

/**
 * Filtros globais numa linha acima dos gráficos (doc 18 §3.1): período,
 * plataforma, gênero, status, modo, importados e comparação. Tudo na URL.
 */
export function StatsFiltersBar({ filters, today, onChange }: StatsFiltersBarProps) {
  const platforms = usePlatforms();
  const genres = useGenres();
  const year = Number(today.slice(0, 4));
  const month = today.slice(0, 7);
  const periodo = filters.periodo ?? String(year);
  const years = Array.from({ length: 10 }, (_, index) => String(year - index));
  const isCustomYear = /^\d{4}$/.test(periodo) && !years.includes(periodo);
  const isOtherMonth = /^\d{4}-\d{2}$/.test(periodo) && periodo !== month;
  const active =
    filters.periodo !== undefined ||
    Boolean(filters.plataforma ?? filters.genero ?? filters.status ?? filters.modo) ||
    filters.importados === '0';

  // No celular só o período fica à vista; o resto abre no botão, para os números virem logo (24/12).
  const [open, setOpen] = useState(false);
  const extraId = useId();
  const extraCount = [
    filters.plataforma,
    filters.genero,
    filters.status,
    filters.modo,
    filters.importados === '0' && '0',
    filters.comparar === '1' && '1',
  ].filter(Boolean).length;

  return (
    <div role="group" aria-label="Filtros" className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-muted">Período</span>
        <Select
          value={periodo}
          onChange={(event) => {
            onChange({ periodo: event.target.value, de: undefined, ate: undefined });
          }}
        >
          <option value={month}>Este mês</option>
          {isOtherMonth && <option value={periodo}>{periodo}</option>}
          {years.map((option) => (
            <option key={option} value={option}>
              {option === String(year) ? `Este ano (${option})` : option}
            </option>
          ))}
          {isCustomYear && <option value={periodo}>{periodo}</option>}
          <option value="vida">Toda a vida</option>
          <option value="intervalo">Intervalo…</option>
        </Select>
      </label>
      {periodo === 'intervalo' && (
        <>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">De</span>
            <Input
              type="date"
              max={today}
              value={filters.de ?? ''}
              onChange={(event) => {
                onChange({ de: event.target.value });
              }}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">Até</span>
            <Input
              type="date"
              max={today}
              value={filters.ate ?? ''}
              onChange={(event) => {
                onChange({ ate: event.target.value });
              }}
            />
          </label>
        </>
      )}
      <FilterToggle
        className="lg:hidden"
        open={open}
        count={extraCount}
        controls={extraId}
        onToggle={() => {
          setOpen((value) => !value);
        }}
      />
      <div
        id={extraId}
        className={cn(
          open ? 'grid' : 'hidden',
          'w-full grid-cols-2 items-end gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-3 lg:contents',
        )}
      >
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">Plataforma</span>
          <Select
            value={filters.plataforma ?? ''}
            onChange={(event) => {
              onChange({ plataforma: event.target.value || undefined });
            }}
          >
            <option value="">Todas</option>
            <PlatformOptions platforms={platforms.data ?? []} scope="filter" />
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">Gênero</span>
          <Select
            value={filters.genero ?? ''}
            onChange={(event) => {
              onChange({ genero: event.target.value || undefined });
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
          <span className="text-muted">Status</span>
          <Select
            value={filters.status ?? ''}
            onChange={(event) => {
              onChange({ status: (event.target.value || undefined) as StatsFilters['status'] });
            }}
          >
            <option value="">Todos</option>
            {USER_GAME_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">Modo</span>
          <Select
            value={filters.modo ?? ''}
            onChange={(event) => {
              onChange({ modo: (event.target.value || undefined) as StatsFilters['modo'] });
            }}
          >
            <option value="">Todos</option>
            {TRACKING_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {TRACKING_LABELS[mode].label}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input
            type="checkbox"
            checked={filters.importados !== '0'}
            onChange={(event) => {
              onChange({ importados: event.target.checked ? undefined : '0' });
            }}
          />
          Incluir importados
        </label>
        {periodo !== 'vida' && (
          <label className="flex items-center gap-2 pb-2 text-sm">
            <input
              type="checkbox"
              checked={filters.comparar === '1'}
              onChange={(event) => {
                onChange({ comparar: event.target.checked ? '1' : undefined });
              }}
            />
            Comparar com o período anterior
          </label>
        )}
      </div>
      {active && (
        <Button
          variant="ghost"
          size="sm"
          className="mb-1"
          onClick={() => {
            onChange({
              periodo: undefined,
              de: undefined,
              ate: undefined,
              plataforma: undefined,
              genero: undefined,
              status: undefined,
              modo: undefined,
              importados: undefined,
            });
          }}
        >
          Limpar filtros
        </Button>
      )}
    </div>
  );
}
