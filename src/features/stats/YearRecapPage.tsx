import { Link, useParams } from 'react-router';

import type { YearRecap } from '../../domain/stats/types';
import { BarList } from '../../shared/charts/BarList';
import { ChartFigure } from '../../shared/charts/ChartFigure';
import { ColumnChart } from '../../shared/charts/ColumnChart';
import { CoverImage } from '../../shared/ui/CoverImage';
import { EmptyState } from '../../shared/ui/EmptyState';
import { useUserClock } from '../journey/use-journey';
import { bucketLabels, formatCount, formatHoursAxis, formatTime, plural } from './format';
import { played, recapSentences, versus } from './sentences';
import { QueryBlock, StatList } from './parts';
import { useHeatmap, useYearRecap } from './use-stats';
import { ActivityMap } from './views/ActivityView';
import { OfflineDataNotice } from '../sync/OfflineDataNotice';

function Recap({ recap }: { recap: YearRecap }) {
  const { overview, previous, completions, playtime, year } = recap;
  const heatmap = useHeatmap(year, false);
  const sentences = recapSentences(recap);
  const outside = completions.outside.unknown + completions.outside.partial;
  return (
    <div className="flex flex-col gap-6">
      {sentences.length > 0 ? (
        <ul className="flex flex-col gap-1 text-lg">
          {sentences.map((sentence) => (
            <li key={sentence}>{sentence}</li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">Nada registrado com data em {year}.</p>
      )}
      {recap.top_games.length > 0 && (
        <section aria-label="Jogos do ano">
          <ol className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {recap.top_games.map((game, index) => (
              <li key={game.user_game_id ?? index} className="flex flex-col gap-1 text-sm">
                {game.user_game_id ? (
                  <Link
                    to={`/biblioteca/jogo/${game.user_game_id}`}
                    className="flex flex-col gap-1 hover:text-accent"
                  >
                    <CoverImage title={game.title ?? ''} url={game.cover_url ?? null} />
                    <span className="truncate">{game.title}</span>
                  </Link>
                ) : (
                  <>
                    <CoverImage title={game.title ?? ''} url={game.cover_url ?? null} />
                    <span className="truncate">{game.title}</span>
                  </>
                )}
                <span className="text-muted">{formatTime(game.value ?? 0)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <StatList
        label={`Números de ${String(year)}`}
        items={[
          {
            label: 'jogados',
            value: formatTime(played(overview)),
            hint: versus(played(overview), played(previous), formatTime, year),
          },
          {
            label: 'conclusões',
            value: formatCount(overview.completions.total),
            hint: versus(overview.completions.total, previous.completions.total, formatCount, year),
          },
          {
            label: 'jogos adicionados',
            value: formatCount(overview.library.added_in_period),
            hint: versus(
              overview.library.added_in_period,
              previous.library.added_in_period,
              formatCount,
              year,
            ),
          },
          {
            label: 'maior sequência',
            value: plural(recap.activity.longest_streak, 'dia', 'dias'),
          },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartFigure
          title="Tempo por mês"
          table={{
            columns: ['Mês', 'Tempo'],
            rows: playtime.series.map((point) => [
              bucketLabels(point.start, 'month').label,
              formatTime(point.seconds + point.approx_seconds),
            ]),
          }}
          empty={
            playtime.total_seconds + playtime.approx_seconds === 0 ? 'Sem tempo com data.' : null
          }
        >
          <ColumnChart
            label="Tempo por mês"
            series={[{ name: 'Tempo', tone: 'primary' }]}
            data={playtime.series.map((point) => ({
              ...bucketLabels(point.start, 'month'),
              values: [point.seconds + point.approx_seconds],
            }))}
            format={formatTime}
            formatAxis={formatHoursAxis}
            height={160}
          />
        </ChartFigure>
        <ChartFigure
          title="Conclusões por mês"
          footnote={
            outside > 0
              ? `${plural(outside, 'conclusão sem data exata ficou', 'conclusões sem data exata ficaram')} fora do gráfico.`
              : null
          }
          table={{
            columns: ['Mês', 'Primeiras', 'Replays'],
            rows: completions.series.map((point) => [
              bucketLabels(point.start, 'month').label,
              formatCount(point.first),
              formatCount(point.replays),
            ]),
          }}
          empty={completions.total === 0 ? `Nenhuma conclusão em ${String(year)}.` : null}
        >
          <ColumnChart
            label="Conclusões por mês"
            series={[
              { name: 'Primeira vez', tone: 'primary' },
              { name: 'Replay', tone: 'secondary' },
            ]}
            data={completions.series.map((point) => ({
              ...bucketLabels(point.start, 'month'),
              values: [point.first, point.replays],
            }))}
            format={formatCount}
            height={160}
          />
        </ChartFigure>
      </div>
      {recap.top_genres.length > 0 && (
        <ChartFigure
          title="Seus gêneros do ano"
          description="Pelo tempo jogado."
          table={{
            columns: ['Gênero', 'Tempo'],
            rows: recap.top_genres.map((item) => [
              item.label ?? 'Sem gênero',
              formatTime(item.value ?? 0),
            ]),
          }}
        >
          <BarList
            label="Gêneros do ano"
            format={formatTime}
            items={recap.top_genres.map((item, index) => ({
              key: item.key ?? String(index),
              label: item.label ?? 'Sem gênero',
              value: item.value ?? 0,
            }))}
          />
        </ChartFigure>
      )}
      <QueryBlock query={heatmap} label="o mapa de atividade" className="h-40">
        {(data) => <ActivityMap data={data} layer="events" />}
      </QueryBlock>
    </div>
  );
}

/** Resumo do ano (Fase 6C, doc 18 §3.2): composição das visões para o ano Y + Y−1. */
export function YearRecapPage() {
  const { ano = '' } = useParams();
  const { today } = useUserClock();
  const current = Number(today.slice(0, 4));
  const year = /^\d{4}$/.test(ano) ? Number(ano) : NaN;
  const valid = Number.isInteger(year) && year >= 1970 && year <= current;
  const recap = useYearRecap(valid ? year : current);

  if (!valid) {
    return (
      <EmptyState
        title="Ano inválido"
        description="Escolha um ano entre 1970 e o ano atual."
        action={
          <Link to={`/estatisticas/ano/${String(current)}`} className="text-accent">
            Ver {current}
          </Link>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-muted">
          <Link to={`/estatisticas?periodo=${String(year)}`} className="hover:text-text">
            Estatísticas
          </Link>{' '}
          / Resumo do ano
        </p>
        <h1 className="font-display text-4xl">Seu {year}</h1>
        <nav aria-label="Outros anos" className="flex gap-4 text-sm">
          <Link to={`/estatisticas/ano/${String(year - 1)}`} className="text-accent">
            ← {year - 1}
          </Link>
          {year < current && (
            <Link to={`/estatisticas/ano/${String(year + 1)}`} className="text-accent">
              {year + 1} →
            </Link>
          )}
        </nav>
      </header>
      <OfflineDataNotice port="stats" />
      <QueryBlock query={recap} label="o resumo do ano" className="h-96">
        {(data) => <Recap recap={data} />}
      </QueryBlock>
    </div>
  );
}
