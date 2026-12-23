import { useId } from 'react';

import { GRID, SERIES_COLORS, SERIES_HIGHLIGHT, SURFACE } from './palette';
import { labelStride, niceTicks } from './scale';
import { useChartNav, useWidth } from './use-chart-nav';

export interface ColumnSeries {
  name: string;
  /** `approx`: âmbar hachurado (valor aproximado; não depende só de cor). */
  tone: 'primary' | 'secondary' | 'approx';
}

export interface ColumnDatum {
  /** Rótulo completo (tooltip e anúncio). */
  label: string;
  /** Rótulo curto do eixo. */
  tick: string;
  /** Um valor por série, empilhados na ordem. */
  values: number[];
}

interface ColumnChartProps {
  /** Nome acessível do gráfico (o título da figura). */
  label: string;
  series: ColumnSeries[];
  data: ColumnDatum[];
  format: (value: number) => string;
  /** Rótulo compacto do eixo (padrão: `format`). */
  formatAxis?: (value: number) => string;
  height?: number;
}

const PAD = { top: 12, right: 8, bottom: 24, left: 44 };

/** Coluna com o topo arredondado (até 6 px) e base reta. */
function columnPath(x: number, y: number, width: number, height: number, rounded: boolean) {
  const r = rounded ? Math.min(6, width / 2, height) : 0;
  return `M${String(x)},${String(y + height)}V${String(y + r)}Q${String(x)},${String(y)} ${String(x + r)},${String(y)}H${String(x + width - r)}Q${String(x + width)},${String(y)} ${String(x + width)},${String(y + r)}V${String(y + height)}Z`;
}

/**
 * Colunas (1 ou mais séries empilhadas) em SVG (ADR-044): eixo único, grade
 * discreta, folga de 2 px entre segmentos, tooltip por mouse e teclado
 * (setas), anúncio em região viva. Legenda com 2+ séries.
 */
export function ColumnChart({
  label,
  series,
  data,
  format,
  formatAxis = format,
  height = 200,
}: ColumnChartProps) {
  const id = useId();
  const { ref, width } = useWidth<HTMLDivElement>();
  const { active, setActive, containerProps } = useChartNav(data.length);
  const totals = data.map((datum) => datum.values.reduce((sum, value) => sum + value, 0));
  const ticks = niceTicks(Math.max(0, ...totals), 4, totals.every(Number.isInteger));
  const top = ticks[ticks.length - 1] ?? 1;
  const plotWidth = Math.max(40, width - PAD.left - PAD.right);
  const plotHeight = height - PAD.top - PAD.bottom;
  const band = plotWidth / Math.max(1, data.length);
  const barWidth = Math.max(2, Math.min(28, band * 0.62));
  const stride = labelStride(data.length, plotWidth);
  const y = (value: number) => PAD.top + plotHeight - (value / top) * plotHeight;
  const activeDatum = active === null ? null : data[active];
  const describe = (datum: ColumnDatum) =>
    `${datum.label}: ${
      series.length === 1
        ? format(datum.values[0] ?? 0)
        : series.map((item, index) => `${item.name} ${format(datum.values[index] ?? 0)}`).join(', ')
    }`;

  return (
    <div className="flex flex-col gap-2">
      {series.length > 1 && (
        <ul className="flex flex-wrap gap-4 text-xs text-muted" aria-label="Legenda">
          {series.map((item) => (
            <li key={item.name} className="flex items-center gap-1.5">
              <svg width="12" height="12" aria-hidden="true">
                <rect
                  width="12"
                  height="12"
                  rx="2"
                  fill={item.tone === 'secondary' ? SERIES_COLORS.secondary : SERIES_COLORS.primary}
                />
                {item.tone === 'approx' && (
                  <path d="M0,12L12,0M-3,3L3,-3M9,15L15,9" stroke={SURFACE} strokeWidth="2" />
                )}
              </svg>
              {item.name}
            </li>
          ))}
        </ul>
      )}
      <div
        ref={ref}
        role="group"
        aria-label={`${label}. Use as setas para percorrer os valores.`}
        aria-describedby={`${id}-live`}
        className="relative rounded-md focus-visible:outline-2 focus-visible:outline-accent"
        {...containerProps}
      >
        <svg width={width} height={height} aria-hidden="true" className="block">
          <defs>
            {(['primary', 'secondary'] as const).map((tone) => (
              <linearGradient key={tone} id={`${id}-${tone}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={SERIES_HIGHLIGHT[tone]} />
                <stop offset="1" stopColor={SERIES_COLORS[tone]} />
              </linearGradient>
            ))}
            <pattern
              id={`${id}-hatch`}
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="6" height="6" fill={SERIES_COLORS.primary} />
              <line x1="0" y1="0" x2="0" y2="6" stroke={SURFACE} strokeWidth="2" />
            </pattern>
          </defs>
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
                {formatAxis(tick)}
              </text>
            </g>
          ))}
          {data.map((datum, index) => {
            const x = PAD.left + index * band + (band - barWidth) / 2;
            let base = 0;
            const segments = datum.values.map((value, seriesIndex) => {
              const from = base;
              base += value;
              return { value, from, to: base, seriesIndex };
            });
            const lastVisible = segments.filter((segment) => segment.value > 0).at(-1)?.seriesIndex;
            return (
              <g
                key={`${datum.tick}-${String(index)}`}
                opacity={active === null || active === index ? 1 : 0.55}
                onMouseEnter={() => {
                  setActive(index);
                }}
              >
                {/* Alvo de hover maior que a marca. */}
                <rect
                  x={PAD.left + index * band}
                  y={PAD.top}
                  width={band}
                  height={plotHeight}
                  fill="transparent"
                />
                {segments.map((segment) => {
                  if (segment.value <= 0) {
                    return null;
                  }
                  const tone = series[segment.seriesIndex]?.tone ?? 'primary';
                  const segTop = y(segment.to);
                  // Folga de 2 px entre segmentos empilhados.
                  const segHeight = Math.max(
                    1,
                    y(segment.from) - segTop - (segment.from > 0 ? 2 : 0),
                  );
                  return (
                    <path
                      key={segment.seriesIndex}
                      d={columnPath(
                        x,
                        segTop,
                        barWidth,
                        segHeight,
                        segment.seriesIndex === lastVisible,
                      )}
                      fill={
                        tone === 'approx'
                          ? `url(#${id}-hatch)`
                          : tone === 'secondary'
                            ? `url(#${id}-secondary)`
                            : `url(#${id}-primary)`
                      }
                    />
                  );
                })}
                {index % stride === 0 && (
                  <text
                    x={PAD.left + index * band + band / 2}
                    y={height - 6}
                    textAnchor="middle"
                    fontSize="11"
                    fill="currentColor"
                    className="text-muted"
                  >
                    {datum.tick}
                  </text>
                )}
              </g>
            );
          })}
          <line
            x1={PAD.left}
            x2={PAD.left + plotWidth}
            y1={y(0)}
            y2={y(0)}
            stroke="#45454d"
            strokeWidth="1"
          />
        </svg>
        {activeDatum && active !== null && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-md border border-border-strong bg-surface-raised px-2 py-1 text-xs shadow-lg"
            style={{
              left: Math.min(width - 80, Math.max(80, PAD.left + active * band + band / 2)),
              top: 0,
            }}
          >
            <p className="font-medium">{activeDatum.label}</p>
            {series.map((item, index) => (
              <p key={item.name} className="text-muted">
                {series.length > 1 && `${item.name}: `}
                <span className="text-text">{format(activeDatum.values[index] ?? 0)}</span>
              </p>
            ))}
          </div>
        )}
        <p id={`${id}-live`} aria-live="polite" className="sr-only">
          {activeDatum ? describe(activeDatum) : ''}
        </p>
      </div>
    </div>
  );
}
