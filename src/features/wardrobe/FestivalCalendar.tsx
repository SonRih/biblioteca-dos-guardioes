import { cn } from '../../shared/cn';
import { formatDayMonth } from '../../shared/format';
import { useFestivals } from '../progress/use-progress';
import { eventInfo } from './event';

/**
 * Calendário de festas (ADR-100): as datas dos próximos doze meses. A festa cujos prêmios já existem
 * aparece com a arte dela; as outras, em preparação.
 */
export function FestivalCalendar() {
  const festivals = useFestivals().data ?? [];
  if (festivals.length === 0) return null;
  return (
    <section aria-labelledby="titulo-calendario" className="flex flex-col gap-4">
      <div>
        <h2 id="titulo-calendario" className="font-display text-2xl">
          Calendário de festas
        </h2>
        <p className="text-muted">Cada festa abre sozinha na data dela.</p>
      </div>
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {festivals.map((festival) => {
          const info = festival.ready ? eventInfo(festival.series) : null;
          return (
            <li
              key={festival.key}
              className={cn(
                'relative isolate flex min-h-28 flex-col justify-end gap-0.5 overflow-hidden rounded-2xl border p-4',
                festival.open ? 'border-accent' : 'border-border',
                !info && 'bg-surface',
              )}
            >
              {info && (
                <>
                  <img
                    src={info.art}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 -z-10 size-full object-cover object-[72%_50%]"
                  />
                  <span className="absolute inset-0 -z-10 bg-gradient-to-r from-black/85 via-black/60 to-black/10" />
                </>
              )}
              <h3 className="font-display text-lg leading-tight">{festival.name}</h3>
              <p className="text-sm">
                {formatDayMonth(festival.startsOn)} a {formatDayMonth(festival.endsOn)} de{' '}
                {festival.endsOn.slice(0, 4)}
              </p>
              <p className={cn('text-sm', festival.open && info ? 'text-accent' : 'text-white/75')}>
                {!info ? 'Em preparação' : festival.open ? 'Aberta agora' : 'Prêmios prontos'}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
