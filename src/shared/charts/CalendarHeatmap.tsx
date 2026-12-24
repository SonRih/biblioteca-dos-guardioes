import { useId } from 'react';

import { HEAT_RAMP, SURFACE } from './palette';
import { heatLevels } from './scale';
import { useChartNav, useWidth } from './use-chart-nav';

export interface HeatDay {
  /** YYYY-MM-DD */
  date: string;
  value: number;
}

interface CalendarHeatmapProps {
  label: string;
  year: number;
  days: HeatDay[];
  /** Texto do dia para tooltip e anúncio ("12 de mar.: 3 eventos"). */
  describe: (date: string, value: number) => string;
  /** Sem rótulos dos dias e células que se ajustam à largura do cartão (Início, perfil). */
  compact?: boolean;
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const WEEKDAYS = ['seg', '', 'qua', '', 'sex', '', ''];

/**
 * Mapa de atividade do ano (ADR-044): semanas em colunas (segunda a domingo),
 * rampa sequencial âmbar. ←/→ andam uma semana, ↑/↓ um dia; o dia ativo é
 * anunciado. Legenda "menos → mais"; os números ficam no resumo e na tabela.
 */
export function CalendarHeatmap({
  label,
  year,
  days,
  describe,
  compact = false,
}: CalendarHeatmapProps) {
  const id = useId();
  const byDate = new Map(days.map((day) => [day.date, day.value]));
  const start = new Date(Date.UTC(year, 0, 1));
  const offset = (start.getUTCDay() + 6) % 7; // segunda = 0
  const total = (Date.UTC(year + 1, 0, 1) - start.getTime()) / 86_400_000;
  const dates = Array.from({ length: total }, (_, index) =>
    new Date(start.getTime() + index * 86_400_000).toISOString().slice(0, 10),
  );
  const { active, setActive, containerProps } = useChartNav(dates.length, {
    horizontal: 7,
    vertical: 1,
  });
  const level = heatLevels(days.map((day) => day.value));
  const { ref, width } = useWidth<HTMLDivElement>(0);
  const left = compact ? 0 : 26;
  const top = 14;
  const weeks = Math.ceil((offset + total) / 7);
  // Compacto: o ano ocupa a largura toda. O dia vai de 9 a 48 px; em telas muito largas o que
  // ainda sobra vira espaço entre os dias (até 7 px).
  const pitch = Math.floor((width - left) / weeks);
  const cell = compact ? Math.min(48, Math.max(9, pitch - (pitch > 24 ? 3 : 2))) : 12;
  const gap = compact ? Math.min(7, Math.max(2, pitch - cell)) : 2;
  // No compacto o dia vira um retângulo deitado: enche a largura sem deixar o cartão alto (24/12).
  const cellHeight = compact ? Math.min(18, cell) : cell;
  const rowGap = compact ? Math.min(4, gap) : gap;
  const position = (index: number) => {
    const slot = offset + index;
    return {
      x: left + Math.floor(slot / 7) * (cell + gap),
      y: top + (slot % 7) * (cellHeight + rowGap),
    };
  };
  const activeDate = active === null ? null : dates[active];

  return (
    <div ref={ref} className="flex flex-col gap-2">
      <div
        role="group"
        aria-label={`${label}. Use as setas para percorrer os dias.`}
        aria-describedby={`${id}-live`}
        className="relative max-w-full overflow-x-auto rounded-md focus-visible:outline-2 focus-visible:outline-accent"
        {...containerProps}
      >
        <svg
          width={left + weeks * (cell + gap)}
          height={top + 7 * (cellHeight + rowGap)}
          aria-hidden="true"
          className="block"
        >
          {MONTHS.map((month, index) => {
            const first = Math.round((Date.UTC(year, index, 1) - start.getTime()) / 86_400_000);
            return (
              <text
                key={month}
                x={position(first).x}
                y={10}
                fontSize="10"
                fill="currentColor"
                className="text-muted"
              >
                {month}
              </text>
            );
          })}
          {!compact &&
            WEEKDAYS.map((weekday, index) =>
              weekday ? (
                <text
                  key={weekday}
                  x={0}
                  y={top + index * (cell + gap) + cell - 2}
                  fontSize="9"
                  fill="currentColor"
                  className="text-muted"
                >
                  {weekday}
                </text>
              ) : null,
            )}
          {dates.map((date, index) => {
            const { x, y } = position(index);
            const value = byDate.get(date) ?? 0;
            const tone = level(value);
            return (
              <rect
                key={date}
                x={x}
                y={y}
                width={cell}
                height={cellHeight}
                rx={cell > 20 ? 4 : 2}
                fill={tone === 0 ? '#1f1f24' : HEAT_RAMP[tone - 1]}
                stroke={active === index ? '#ececee' : SURFACE}
                strokeWidth={active === index ? 1.5 : 0}
                onMouseEnter={() => {
                  setActive(index);
                }}
              />
            );
          })}
        </svg>
        <p id={`${id}-live`} aria-live="polite" className="sr-only">
          {activeDate ? describe(activeDate, byDate.get(activeDate) ?? 0) : ''}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span aria-hidden={activeDate ? undefined : true}>
          {activeDate ? describe(activeDate, byDate.get(activeDate) ?? 0) : ' '}
        </span>
        <span className="flex items-center gap-1" aria-label="Legenda: de menos a mais atividade">
          menos
          {['#1f1f24', ...HEAT_RAMP].map((color) => (
            <svg key={color} width="10" height="10" aria-hidden="true">
              <rect width="10" height="10" rx="2" fill={color} />
            </svg>
          ))}
          mais
        </span>
      </div>
    </div>
  );
}
