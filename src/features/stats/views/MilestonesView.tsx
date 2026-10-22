import type { DatePrecision } from '../../../domain/library/types';
import type { Milestones } from '../../../domain/stats/types';
import { formatLocalDate, formatPartialDate } from '../../../shared/format';
import { CoverImage } from '../../../shared/ui/CoverImage';
import { formatTime } from '../format';
import { QueryBlock, ViewSection } from '../parts';
import { useMilestones } from '../use-stats';

const when = (value: { date: string | null; precision?: DatePrecision }) =>
  formatPartialDate({ date: value.date, precision: value.precision ?? 'DAY' });

/** Marcos da jornada (doc 18 §3.2): a vida toda, sem filtros. */
function MilestoneList({ data }: { data: Milestones }) {
  const empty =
    data.completion_counts.length === 0 &&
    !data.first_coop &&
    !data.longest_session &&
    data.first_per_platform.length === 0 &&
    data.game_milestones.length === 0;
  if (empty) {
    return (
      <p className="text-sm text-muted">
        Os marcos aparecem quando você registrar conclusões, sessões e momentos.
      </p>
    );
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {data.completion_counts.length > 0 && (
        <section className="rounded-xl border border-border bg-surface p-4 lg:col-span-2">
          <h3 className="font-display text-lg">Conclusões que contam</h3>
          <ol className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {data.completion_counts.map((item) => (
              <li key={item.number} className="flex flex-col gap-1 text-sm">
                <CoverImage title={item.title} url={item.cover_url} />
                <span className="font-display text-base">{item.number}ª conclusão</span>
                <span>{item.title}</span>
                <span className="text-muted">{when(item)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <section className="rounded-xl border border-border bg-surface p-4">
        <h3 className="font-display text-lg">Primeiras vezes e recordes</h3>
        <ul className="mt-2 flex flex-col gap-2 text-sm">
          {data.first_coop && (
            <li>
              Primeiro co-op: <strong>{data.first_coop.title}</strong>{' '}
              <span className="text-muted">({when(data.first_coop)})</span>
            </li>
          )}
          {data.longest_session && (
            <li>
              Maior sessão: <strong>{formatTime(data.longest_session.seconds)}</strong> em{' '}
              {data.longest_session.title}{' '}
              <span className="text-muted">
                ({formatLocalDate(data.longest_session.date, 'long')})
              </span>
            </li>
          )}
          {data.first_per_platform.map((item) => (
            <li key={item.platform}>
              Primeiro em {item.platform}: <strong>{item.title}</strong>{' '}
              <span className="text-muted">({formatLocalDate(item.date, 'long')})</span>
            </li>
          ))}
        </ul>
      </section>
      {data.game_milestones.length > 0 && (
        <section className="rounded-xl border border-border bg-surface p-4">
          <h3 className="font-display text-lg">Marcos nos jogos sem fim</h3>
          <ul className="mt-2 flex flex-col gap-2 text-sm">
            {data.game_milestones.map((item, index) => (
              <li key={`${item.title}-${String(index)}`}>
                <strong>{item.title}</strong>
                {item.moment && `: ${item.moment}`}{' '}
                <span className="text-muted">({when(item)})</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function MilestonesView() {
  const milestones = useMilestones();
  return (
    <ViewSection title="Marcos">
      <p className="text-sm text-muted">Da sua jornada inteira; os filtros não se aplicam aqui.</p>
      <QueryBlock query={milestones} label="os marcos">
        {(data) => <MilestoneList data={data} />}
      </QueryBlock>
    </ViewSection>
  );
}
