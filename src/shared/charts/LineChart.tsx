import { useId } from 'react';

import { GRID, SERIES_COLORS, SURFACE } from './palette';
import { labelStride, niceTicks } from './scale';
import { useChartNav, useWidth } from './use-chart-nav';

export interface LinePoint {
  label: string;
  tick: string;
  value: number;
}

interface LineChartProps {
  label: string;
  data: LinePoint[];
  format: (value: number) => string;
  height?: number;
}

const PAD = { top: 12, right: 12, bottom: 24, left: 40 };

/**
 * Linha de uma série (ADR-044): 2 px, área a 10%, cruz e ponto com anel de
 * 2 px no valor ativo (mouse ou setas), anúncio em região viva.
 */
export function LineChart({ label, data, format, height = 180 }: LineChartProps) {
  const id = useId();
  const { ref, width } = useWidth<HTMLDivElement>();
  const { active, setActive, containerProps } = useChartNav(data.length);
  const values = data.map((point) => point.value);
  const ticks = niceTicks(Math.max(0, ...values), 4, values.every(Number.isInteger));
  const top = ticks[ticks.length - 1] ?? 1;
  const plotWidth = Math.max(40, width - PAD.left - PAD.right);
  const plotHeight = height - PAD.top - PAD.bottom;
  const step = data.length > 1 ? plotWidth / (data.length - 1) : 0;
  const x = (index: number) => PAD.left + (data.length > 1 ? index * step : plotWidth / 2);
  const y = (value: number) => PAD.top + plotHeight - (value / top) * plotHeight;
  const line = data
    .map(
      (point, index) => `${index === 0 ? 'M' : 'L'}${String(x(index))},${String(y(point.value))}`,
    )
    .join('');
  const area = data.length
    ? `${line}L${String(x(data.length - 1))},${String(y(0))}L${String(x(0))},${String(y(0))}Z`
    : '';
  const stride = labelStride(data.length, plotWidth);
  const current = active === null ? null : data[active];

  return (
    <div
      ref={ref}
      role="group"
      aria-label={`${label}. Use as setas para percorrer os valores.`}
      aria-describedby={`${id}-live`}
      className="relative rounded-md focus-visible:outline-2 focus-visible:outline-accent"
      {...containerProps}
      onMouseMove={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        const index = step ? Math.round((event.clientX - box.left - PAD.left) / step) : 0;
        setActive(Math.min(data.length - 1, Math.max(0, index)));
      }}
    >
      <svg width={width} height={height} aria-hidden="true" className="block">
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={PAD.left + plotWidth}
              y1={y(tick)}
              y2={y(tick)}
              stroke={GRID}
              strokeWidth="1"
            />
            <text
              x={PAD.left - 6}
              y={y(tick)}
              dy="0.32em"
              textAnchor="end"
              fontSize="11"
              fill="currentColor"
              className="text-muted"
            >
              {format(tick)}
            </text>
          </g>
        ))}
        <path d={area} fill={SERIES_COLORS.primary} opacity="0.1" />
        <path
          d={line}
          fill="none"
          stroke={SERIES_COLORS.primary}
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {data.map((point, index) =>
          index % stride === 0 ? (
            <text
              key={`${point.tick}-${String(index)}`}
              x={x(index)}
              y={height - 6}
              textAnchor="middle"
              fontSize="11"
              fill="currentColor"
              className="text-muted"
            >
              {point.tick}
            </text>
          ) : null,
        )}
        {current && active !== null && (
          <g>
            <line
              x1={x(active)}
              x2={x(active)}
              y1={PAD.top}
              y2={y(0)}
              stroke="#45454d"
              strokeWidth="1"
            />
            <circle
              cx={x(active)}
              cy={y(current.value)}
              r="5"
              fill={SERIES_COLORS.primary}
              stroke={SURFACE}
              strokeWidth="2"
            />
          </g>
        )}
      </svg>
      {current && active !== null && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-md border border-border-strong bg-surface-raised px-2 py-1 text-xs shadow-lg"
          style={{ left: Math.min(width - 70, Math.max(70, x(active))) }}
        >
          <p className="font-medium">{current.label}</p>
          <p>{format(current.value)}</p>
        </div>
      )}
      <p id={`${id}-live`} aria-live="polite" className="sr-only">
        {current ? `${current.label}: ${format(current.value)}` : ''}
      </p>
    </div>
  );
}
