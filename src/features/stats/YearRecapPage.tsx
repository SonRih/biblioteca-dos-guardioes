import { Link, useParams } from 'react-router';

import type { YearRecap } from '../../domain/stats/types';
import { BarList } from '../../shared/charts/BarList';
import { ChartFigure } from '../../shared/charts/ChartFigure';
import { ColumnChart } from '../../shared/charts/ColumnChart';
import { cn } from '../../shared/cn';
import { CoverImage } from '../../shared/ui/CoverImage';
import { EmptyState } from '../../shared/ui/EmptyState';
import { useUserClock } from '../journey/use-journey';
import { bucketLabels, formatCount, formatHoursAxis, formatTime, plural } from './format';
import { played, recapSentences, versus } from './sentences';
import { QueryBlock, StatList } from './parts';
import { useHeatmap, useYearRecap } from './use-stats';
import { ActivityInsightsPanel } from './ActivityInsightsPanel';
import { ActivityMap } from './views/ActivityView';
import { OfflineDataNotice } from '../sync/OfflineDataNotice';

/** Jogos do ano em lista, com a barra de horas: a capa é pequena de propósito (24/12). */
function TopGames({ games }: { games: YearRecap['year_games'] }) {
  const max = Math.max(1, ...games.map((game) => game.value ?? 0));
  return (
    <section
      aria-label="Jogos do ano"
      className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-gradient-to-b from-surface-raised/70 to-surface p-5"
    >
      <h2 className="font-display text-base sm:text-lg">Jogos do ano, em horas</h2>
      <ol className="flex flex-col gap-3">
        {games.map((game, index) => (
          <li key={game.user_game_id ?? index} className="flex items-center gap-4">
            <CoverImage
              title={game.title ?? ''}
              url={game.cover_url ?? null}
              className="w-12 shrink-0 [&_span]:hidden"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-4">
                {game.user_game_id ? (
                  <Link
                    to={`/biblioteca/jogo/${game.user_game_id}`}
                    className="truncate font-medium hover:text-accent"
                  >
                    {game.title}
                  </Link>
                ) : (
                  <span className="truncate font-medium">{game.title}</span>
                )}
                <span className="shrink-0 font-display tabular-nums">
                  {formatTime(game.value ?? 0)}
                </span>
              </div>
              <span
                aria-hidden="true"
                className="h-1.5 rounded-full bg-accent"
                style={{ width: `${String(Math.max(1.5, ((game.value ?? 0) / max) * 100))}%` }}
              />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Recap({ recap }: { recap: YearRecap }) {
  const { overview, previous, completions, playtime, year } = recap;
  const heatmap = useHeatmap(year, false);
  const { today } = useUserClock();
  const sentences = recapSentences(recap);
  const outside = completions.outside.unknown + completions.outside.partial;
  const hasGenres = recap.year_genres.length > 0;
  return (
    <div className="flex flex-col gap-4">
      <StatList
        label={`Números de ${String(year)}`}
        items={[
          {
            label: 'jogados',
            value: formatTime(recap.year_seconds),
            hint:
              recap.year_seconds > played(overview)
                ? 'sessões e tempo até zerar'
                : versus(played(overview), played(previous), formatTime, year),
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
      <div className={cn('grid gap-4', recap.year_games.length > 0 && 'lg:grid-cols-2')}>
        <section
          aria-label="O ano em frases"
          className="flex min-w-0 flex-col justify-center gap-3 rounded-2xl border border-border bg-gradient-to-b from-surface-raised/70 to-surface p-5"
        >
          {sentences.length > 0 ? (
            <ul className="flex flex-col gap-2 sm:text-lg">
              {sentences.map((sentence) => (
                <li key={sentence}>{sentence}</li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">Nada registrado com data em {year}.</p>
          )}
          <Link
            to={`/retrospectiva/${String(year)}`}
            className="self-start text-sm text-accent hover:underline"
          >
            Ver a retrospectiva de {year}
          </Link>
          <Link
            to={`/retrospectiva/${String(year)}?cena=cartao`}
            className="self-start text-sm text-accent hover:underline"
          >
            Baixar o cartão de {year}
          </Link>
        </section>
        {recap.year_games.length > 0 && <TopGames games={recap.year_games} />}
      </div>
      <div className={cn('grid gap-4 lg:grid-cols-2', hasGenres && '2xl:grid-cols-3')}>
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
        {hasGenres && (
          <ChartFigure
            title="Seus gêneros do ano"
            description="Sessões ou tempo até zerar, o que for maior em cada jogo."
            table={{
              columns: ['Gênero', 'Tempo'],
              rows: recap.year_genres.map((item) => [
                item.label ?? 'Sem gênero',
                formatTime(item.value ?? 0),
              ]),
            }}
          >
            <BarList
              label="Gêneros do ano"
              format={formatTime}
              items={recap.year_genres.map((item, index) => ({
                key: item.key ?? String(index),
                label: item.label ?? 'Sem gênero',
                value: item.value ?? 0,
              }))}
            />
          </ChartFigure>
        )}
      </div>
      <QueryBlock query={heatmap} label="o mapa de atividade" className="h-40">
        {(data) => (
          <ActivityMap
            data={data}
            layer="events"
            compact
            side={<ActivityInsightsPanel data={data} today={today} />}
          />
        )}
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
