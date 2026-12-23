import { CATEGORY_COLORS, SURFACE } from './palette';

export interface DonutItem {
  key: string;
  label: string;
  value: number;
}

interface DonutChartProps {
  /** Nome acessível da lista (o título da figura). */
  label: string;
  items: DonutItem[];
  format: (value: number) => string;
  /** Número grande no centro (ex.: o total) e a legenda curta embaixo dele. */
  centerValue: string;
  centerLabel: string;
}

const SIZE = 168;
const STROKE = 22;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
/** Folga entre fatias, em px do arco (a superfície aparece entre elas). */
const GAP = 3;

/**
 * Rosca de partes de um todo (Fase 15, painel; ADR-044): o desenho é decorativo, a leitura fica
 * na legenda, que é uma lista com rótulo, valor e porcentagem — legível sem cor e sem mouse.
 */
export function DonutChart({ label, items, format, centerValue, centerLabel }: DonutChartProps) {
  const visible = items.filter((item) => item.value > 0);
  const total = visible.reduce((sum, item) => sum + item.value, 0);
  const lengths = visible.map((item) => (total > 0 ? (item.value / total) * CIRCUMFERENCE : 0));
  const arcs = visible.map((item, index) => ({
    key: item.key,
    color: CATEGORY_COLORS[index % CATEGORY_COLORS.length] ?? CATEGORY_COLORS[0],
    dash: Math.max(0, (lengths[index] ?? 0) - (visible.length > 1 ? GAP : 0)),
    // Onde a fatia começa: a soma das anteriores.
    offset: lengths.slice(0, index).reduce((sum, length) => sum + length, 0),
  }));
  const percent = (value: number) =>
    total > 0 ? `${String(Math.round((value / total) * 100))}%` : '0%';

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
        <svg width={SIZE} height={SIZE} aria-hidden="true" className="-rotate-90">
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke={SURFACE}
            strokeWidth={STROKE}
          />
          {arcs.map((arc) => (
            <circle
              key={arc.key}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke={arc.color}
              strokeWidth={STROKE}
              strokeDasharray={`${String(arc.dash)} ${String(CIRCUMFERENCE)}`}
              strokeDashoffset={-arc.offset}
            />
          ))}
        </svg>
        <div
          aria-hidden="true"
          className="absolute inset-0 flex flex-col items-center justify-center text-center"
        >
          <span className="font-display text-3xl tabular-nums">{centerValue}</span>
          <span className="text-xs text-muted">{centerLabel}</span>
        </div>
      </div>
      <ul aria-label={label} className="flex w-full min-w-0 flex-col gap-2 text-sm">
        {visible.map((item, index) => (
          <li key={item.key} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full"
              style={{
                backgroundColor: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
              }}
            />
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            <span className="tabular-nums">{format(item.value)}</span>
            <span className="w-10 text-right tabular-nums text-muted">{percent(item.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
