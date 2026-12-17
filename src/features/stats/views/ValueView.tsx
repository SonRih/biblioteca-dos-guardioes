import { useMemo, useState } from 'react';
import { Link } from 'react-router';

import { formatCostPerHour, formatMoney } from '../../../domain/purchases/purchases';
import type { CostReading, LibraryValue, ValueItem, ValueKind } from '../../../domain/prices/types';
import { formatDuration } from '../../../shared/format';
import { Button } from '../../../shared/ui/Button';
import { CoverImage } from '../../../shared/ui/CoverImage';
import { Select } from '../../../shared/ui/Select';
import { PlatformOptions } from '../../library/components/PlatformOptions';
import { usePlatforms } from '../../library/library-queries';
import { PriceAttribution, RefreshNote } from '../../prices/PriceAttribution';
import { useLibraryValue, usePriceRefresh } from '../../prices/use-prices';
import { formatCount, plural } from '../format';
import { QueryBlock, StatList, ViewSection } from '../parts';

const BASIS_LABELS: Record<ValueItem['basis'], string> = {
  PAID: 'pago',
  FREE: 'grátis na loja',
  LOW: 'estimado pelo menor preço',
  CURRENT: 'estimado pelo preço atual',
  NONE: 'sem preço',
};

type SortKey = 'title' | 'cost' | 'seconds' | 'perHour' | 'rating';

const KIND_RANK: Record<ValueKind, number> = {
  COUNTED: 0,
  LITTLE_TIME: 1,
  FREE: 2,
  NO_PRICE: 3,
  DEMO: 4,
  OTHER: 5,
};

function perHourLabel(item: ValueItem, currency: string): string {
  switch (item.kind) {
    case 'DEMO':
      return 'demo (fora da conta)';
    case 'OTHER':
      return 'outro produto (fora da conta)';
    case 'COUNTED':
      return formatCostPerHour({ kind: 'COUNTED', value: item.costPerHour }, currency);
    default:
      return formatCostPerHour({ kind: item.kind, value: null }, currency);
  }
}

function sortValue(item: ValueItem, key: SortKey): number | string {
  switch (key) {
    case 'title':
      return item.title.toLocaleLowerCase('pt-BR');
    case 'cost':
      return item.cost ?? -1;
    case 'seconds':
      return item.seconds;
    case 'rating':
      return item.rating ?? -1;
    case 'perHour':
      // Quem tem R$/h vem por valor; depois pouco tempo, grátis e sem preço.
      return item.costPerHour ?? 1_000_000 + KIND_RANK[item.kind];
  }
}

function ValueTable({ data }: { data: LibraryValue }) {
  const [key, setKey] = useState<SortKey>('perHour');
  const [descending, setDescending] = useState(false);
  const rows = useMemo(() => {
    const sorted = [...data.items].sort((a, b) => {
      const left = sortValue(a, key);
      const right = sortValue(b, key);
      const order =
        typeof left === 'string' && typeof right === 'string'
          ? left.localeCompare(right, 'pt-BR')
          : Number(left) - Number(right);
      return (descending ? -order : order) || a.title.localeCompare(b.title, 'pt-BR');
    });
    return sorted;
  }, [data.items, key, descending]);

  const header = (label: string, id: SortKey) => (
    <th
      scope="col"
      aria-sort={key === id ? (descending ? 'descending' : 'ascending') : 'none'}
      className="px-2 py-2 text-left font-medium"
    >
      <button
        type="button"
        className="hover:text-text"
        onClick={() => {
          if (key === id) {
            setDescending((value) => !value);
          } else {
            setKey(id);
            setDescending(id === 'seconds' || id === 'rating' || id === 'cost');
          }
        }}
      >
        {label}
        {key === id ? (descending ? ' ↓' : ' ↑') : ''}
      </button>
    </th>
  );

  if (data.items.length === 0) {
    return <p className="text-sm text-muted">Nenhum jogo neste filtro.</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[40rem] text-sm">
          <caption className="sr-only">Valeu a pena? Um jogo por linha</caption>
          <thead className="bg-surface text-muted">
            <tr>
              {header('Jogo', 'title')}
              <th scope="col" className="px-2 py-2 text-left font-medium">
                Loja
              </th>
              {header('Preço', 'cost')}
              {header('Horas', 'seconds')}
              {header('R$/h', 'perHour')}
              {header('Nota', 'rating')}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((item) => (
              <tr key={item.userGameId}>
                <th scope="row" className="px-2 py-2 text-left font-normal">
                  <Link
                    to={`/biblioteca/jogo/${item.userGameId}`}
                    className="flex items-center gap-2 text-accent hover:text-accent-hover"
                  >
                    <CoverImage title={item.title} url={item.coverUrl} className="w-6 shrink-0" />
                    <span>{item.title}</span>
                  </Link>
                </th>
                <td className="px-2 py-2 text-muted">{item.platforms.join(', ') || '—'}</td>
                <td className="px-2 py-2 tabular-nums">
                  {item.cost === null ? (
                    <span className="text-muted">sem preço</span>
                  ) : (
                    <>
                      {item.basis === 'LOW' || item.basis === 'CURRENT' ? '~' : ''}
                      {formatMoney(item.cost, data.currency)}
                      <span className="block text-xs text-muted">{BASIS_LABELS[item.basis]}</span>
                    </>
                  )}
                </td>
                <td className="px-2 py-2 tabular-nums">{formatDuration(item.seconds)}</td>
                <td className="px-2 py-2">{perHourLabel(item, data.currency)}</td>
                <td className="px-2 py-2 tabular-nums">{item.rating ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.itemsTotal > data.items.length && (
        <p className="text-sm text-muted">
          Mostrando {formatCount(data.items.length)} de {formatCount(data.itemsTotal)}. Use o filtro
          por loja para ver o resto.
        </p>
      )}
    </div>
  );
}

function readingStat(label: string, reading: CostReading, currency: string, hint: string) {
  return {
    label,
    value: reading.perHour === null ? '—' : `${formatMoney(reading.perHour, currency)}/h`,
    hint:
      reading.games === 0
        ? 'nenhum jogo nesta leitura'
        : `${hint} · ${plural(reading.games, 'jogo', 'jogos')}${
            reading.estimated > 0 ? ` (${String(reading.estimated)} estimados)` : ''
          }`,
  };
}

function Value({ data, platformId }: { data: LibraryValue; platformId: string | null }) {
  const money = (value: number) => formatMoney(value, data.currency);
  const playedPct = data.games === 0 ? 0 : Math.round((data.played / data.games) * 100);
  const missing = Math.max(data.games - data.paidKnown, 0);
  return (
    <div className="flex flex-col gap-6">
      <StatList
        label="Números da biblioteca"
        items={[
          { label: 'jogos', value: formatCount(data.games), hint: 'sem demos e programas' },
          {
            label: 'jogados',
            value: formatCount(data.played),
            hint: `${String(playedPct)}% jogados`,
          },
          {
            label: 'Vale hoje',
            value: money(data.valueCurrent),
            hint: `preço atual em ${plural(data.valueCurrentKnown, 'jogo', 'jogos')} de ${formatCount(data.games)}`,
          },
          {
            label: 'Pelo menor preço',
            value: money(data.valueLow),
            hint:
              data.valueLowFallback > 0
                ? `menor histórico em ${String(data.valueLowKnown)}; ${String(data.valueLowFallback)} sem histórico usam o atual`
                : `menor histórico em ${plural(data.valueLowKnown, 'jogo', 'jogos')}`,
          },
          {
            label: 'Você pagou',
            value: money(data.paidTotal),
            hint: `preço informado em ${String(data.paidKnown)} de ${formatCount(data.games)} jogos`,
          },
          {
            label: 'preço médio',
            value: data.averagePriceAll === null ? '—' : money(data.averagePriceAll),
            hint:
              data.averagePricePaid === null
                ? 'todos os jogos com preço'
                : `sem os grátis: ${money(data.averagePricePaid)}`,
          },
        ]}
      />
      {missing > 0 && (
        <p className="text-sm text-muted">
          Faltam preços pagos em {plural(missing, 'jogo', 'jogos')}: nesses, o custo é{' '}
          <strong className="text-text">estimado</strong> (menor preço histórico, ou o atual).{' '}
          <Link
            to={`/estatisticas/quanto-paguei${platformId ? `?plataforma=${platformId}` : ''}`}
            className="text-accent hover:text-accent-hover"
          >
            Informar quanto paguei
          </Link>
        </p>
      )}
      {data.otherCurrencyGames > 0 && (
        <p className="text-sm text-muted">
          {plural(data.otherCurrencyGames, 'jogo', 'jogos')} com compra em outra moeda ficou fora
          das contas (não convertemos moedas).
        </p>
      )}

      <ViewSection title="Horas">
        <StatList
          label="Horas jogadas"
          items={[
            { label: 'no total', value: formatDuration(data.hours.total) },
            { label: 'em jogos pagos', value: formatDuration(data.hours.paid) },
            { label: 'em jogos grátis', value: formatDuration(data.hours.free) },
            { label: 'sem preço conhecido', value: formatDuration(data.hours.unknown) },
            {
              label: 'Em demos',
              value: formatDuration(data.hours.demo),
              hint: `${plural(data.demos, 'demo', 'demos')}; fora do valor e do custo`,
            },
            {
              label: 'em outros produtos',
              value: formatDuration(data.hours.other),
              hint: `${plural(data.others, 'item', 'itens')} (programas, DLC, trilhas)`,
            },
          ]}
        />
      </ViewSection>

      <ViewSection title="Custo por hora">
        <StatList
          label="Custo por hora"
          items={[
            readingStat('todos os jogos', data.costPerHour.all, data.currency, 'inclui grátis'),
            readingStat(
              'só os pagos',
              data.costPerHour.paid,
              data.currency,
              'custo maior que zero',
            ),
            readingStat(
              'só os jogados',
              data.costPerHour.played,
              data.currency,
              'com pelo menos algum tempo',
            ),
          ]}
        />
      </ViewSection>

      <ViewSection title="Por loja ou plataforma">
        {data.byPlatform.length === 0 ? (
          <p className="text-sm text-muted">Nenhum jogo ainda.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[36rem] text-sm">
              <caption className="sr-only">
                Valor e horas por loja. Um jogo em duas lojas conta nas duas.
              </caption>
              <thead className="bg-surface text-left text-muted">
                <tr>
                  <th scope="col" className="px-2 py-2 font-medium">
                    Loja
                  </th>
                  <th scope="col" className="px-2 py-2 font-medium">
                    Jogos
                  </th>
                  <th scope="col" className="px-2 py-2 font-medium">
                    Horas
                  </th>
                  <th scope="col" className="px-2 py-2 font-medium">
                    Vale hoje
                  </th>
                  <th scope="col" className="px-2 py-2 font-medium">
                    Menor preço
                  </th>
                  <th scope="col" className="px-2 py-2 font-medium">
                    Você pagou
                  </th>
                  <th scope="col" className="px-2 py-2 font-medium">
                    R$/h
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.byPlatform.map((row) => (
                  <tr key={row.platformId ?? 'none'}>
                    <th scope="row" className="px-2 py-2 text-left font-normal">
                      {row.name}
                    </th>
                    <td className="px-2 py-2 tabular-nums">
                      {row.games}
                      <span className="text-xs text-muted"> ({row.played} jogados)</span>
                    </td>
                    <td className="px-2 py-2 tabular-nums">{formatDuration(row.seconds)}</td>
                    <td className="px-2 py-2 tabular-nums">{money(row.valueCurrent)}</td>
                    <td className="px-2 py-2 tabular-nums">{money(row.valueLow)}</td>
                    <td className="px-2 py-2 tabular-nums">{money(row.paid)}</td>
                    <td className="px-2 py-2 tabular-nums">
                      {row.costPerHour === null ? '—' : `${money(row.costPerHour)}/h`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-muted">
          Um jogo que está em duas lojas conta nas duas linhas; o total acima conta cada jogo uma
          vez.
        </p>
      </ViewSection>

      <ViewSection title="Valeu a pena?">
        <p className="text-sm text-muted">
          Preço pago quando você informou; senão o menor preço histórico ou o atual, marcados com ~
          (estimado). Menos de 1 h jogada mostra “pouco tempo jogado”; demos e outros produtos
          aparecem sinalizados e não entram nas contas.
        </p>
        <ValueTable data={data} />
      </ViewSection>
    </div>
  );
}

/**
 * Valor da biblioteca (Fase 14B, doc 18 regras 22–27): quanto vale, quanto pagou, custo por hora e
 * "valeu a pena?", por loja/plataforma. Tudo vem pronto do servidor; só o dono vê.
 */
export function ValueView({
  platformId,
  onPlatform,
}: {
  platformId: string | null;
  onPlatform: (platformId: string | null) => void;
}) {
  const platforms = usePlatforms();
  const value = useLibraryValue(platformId);
  const refresh = usePriceRefresh('library', true);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">Loja ou plataforma</span>
          <Select
            value={platformId ?? ''}
            onChange={(event) => {
              onPlatform(event.target.value || null);
            }}
          >
            <option value="">Todas</option>
            <PlatformOptions platforms={platforms.data ?? []} scope="filter" />
          </Select>
        </label>
        <Button
          variant="secondary"
          size="sm"
          loading={refresh.state.running}
          onClick={() => void refresh.refresh(true)}
        >
          Atualizar preços
        </Button>
      </div>
      <RefreshNote {...refresh.state} />
      <QueryBlock query={value} label="o valor da biblioteca">
        {(data) => <Value data={data} platformId={platformId} />}
      </QueryBlock>
      <PriceAttribution />
    </div>
  );
}
