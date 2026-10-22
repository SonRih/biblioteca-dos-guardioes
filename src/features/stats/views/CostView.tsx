import { Link } from 'react-router';

import {
  formatCostPerHour,
  formatMoney,
  type CostRankingGame,
  type CostStats,
} from '../../../domain/purchases/purchases';
import type { StatsQuery } from '../../../domain/stats/filters';
import { BarList } from '../../../shared/charts/BarList';
import { ChartFigure } from '../../../shared/charts/ChartFigure';
import { formatDuration } from '../../../shared/format';
import { CoverImage } from '../../../shared/ui/CoverImage';
import { useCostStats } from '../../purchases/use-purchases';
import { formatCount, plural } from '../format';
import { QueryBlock, StatList, ViewSection } from '../parts';

function Ranking({
  title,
  description,
  games,
  currency,
}: {
  title: string;
  description: string;
  games: CostRankingGame[];
  currency: string;
}) {
  return (
    <ChartFigure
      title={title}
      description={description}
      table={{
        columns: ['Jogo', 'Pago', 'Tempo', 'Custo por hora'],
        rows: games.map((game) => [
          game.title,
          formatMoney(game.spent, currency),
          formatDuration(game.seconds),
          formatCostPerHour({ kind: 'COUNTED', value: game.costPerHour }, currency),
        ]),
      }}
      empty={
        games.length === 0
          ? 'Registre quanto pagou nos jogos que você já jogou por 1 h ou mais.'
          : null
      }
    >
      <BarList
        label={title}
        format={(value) => formatCostPerHour({ kind: 'COUNTED', value }, currency)}
        items={games.map((game) => ({
          key: game.userGameId,
          label: game.title,
          value: game.costPerHour,
          hint: `${formatMoney(game.spent, currency)} · ${formatDuration(game.seconds)}`,
          leading: (
            <Link to={`/biblioteca/jogo/${game.userGameId}`} tabIndex={-1} aria-hidden="true">
              <CoverImage title={game.title} url={game.coverUrl} className="w-6 shrink-0" />
            </Link>
          ),
        }))}
      />
    </ChartFigure>
  );
}

function Cost({ data }: { data: CostStats }) {
  const money = (value: number) => formatMoney(value, data.currency);
  return (
    <div className="flex flex-col gap-6">
      <StatList
        label="Gasto e custo por hora"
        items={[
          { label: 'gasto no período', value: money(data.totalSpent) },
          {
            label: 'custo médio por hora',
            value:
              data.averageCostPerHour === null
                ? '—'
                : formatCostPerHour(
                    { kind: 'COUNTED', value: data.averageCostPerHour },
                    data.currency,
                  ),
            hint: `${plural(data.countedGames, 'jogo', 'jogos')} com 1 h ou mais`,
          },
          { label: 'gasto na vida', value: money(data.lifetimeSpent) },
          {
            label: 'grátis',
            value: formatCount(data.freeGames),
            hint: 'fora da média',
          },
          {
            label: 'pouco tempo jogado',
            value: formatCount(data.littleTimeGames),
            hint: 'menos de 1 h: sem custo por hora',
          },
        ]}
      />
      {data.otherCurrencyPurchases > 0 && (
        <p className="text-sm text-muted">
          {plural(data.otherCurrencyPurchases, 'compra', 'compras')} em outra moeda{' '}
          {data.otherCurrencyPurchases === 1 ? 'ficou' : 'ficaram'} fora das contas (não convertemos
          moedas).
        </p>
      )}
      <ViewSection title="Gasto por ano">
        <ChartFigure
          title="Gasto por ano"
          description="Pela data da compra. Compras sem data contam só no total da vida."
          summary={
            data.undatedSpent > 0 ? `${money(data.undatedSpent)} em compras sem data.` : null
          }
          table={{
            columns: ['Ano', 'Gasto'],
            rows: data.byYear.map((item) => [String(item.year), money(item.spent)]),
          }}
          empty={data.byYear.length === 0 ? 'Nenhuma compra com data neste período.' : null}
        >
          <BarList
            label="Gasto por ano"
            format={money}
            items={data.byYear.map((item) => ({
              key: String(item.year),
              label: String(item.year),
              value: item.spent,
            }))}
          />
        </ChartFigure>
      </ViewSection>
      <div className="grid gap-4 lg:grid-cols-2">
        <Ranking
          title="Valeram cada centavo"
          description="O menor custo por hora."
          games={data.best}
          currency={data.currency}
        />
        <Ranking
          title="Ainda não se pagaram"
          description="O maior custo por hora: talvez seja hora de voltar a eles."
          games={data.worst}
          currency={data.currency}
        />
      </div>
    </div>
  );
}

/**
 * Custo por hora (Fase 8.5C, doc 18 regras 14–18): só do próprio usuário.
 * O período filtra o gasto; o custo por hora de cada jogo usa todas as compras.
 */
export function CostView({ query }: { query: StatsQuery }) {
  const stats = useCostStats(query.period);
  return (
    <QueryBlock query={stats} label="o custo por hora">
      {(data) => <Cost data={data} />}
    </QueryBlock>
  );
}
