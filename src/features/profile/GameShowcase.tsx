import { Link } from 'react-router';

import { itemRating, type LibraryItem } from '../../domain/library/library';
import { formatGameRating } from '../../domain/library/rating';
import { profileShowcase } from '../../domain/library/showcase';
import { formatDuration } from '../../shared/format';
import { CoverImage } from '../../shared/ui/CoverImage';
import { STATUS_LABELS } from '../library/labels';

function Slot({
  label,
  item,
  invite,
}: {
  label: string;
  item: LibraryItem | null;
  invite: string;
}) {
  if (!item) {
    return (
      <li className="flex min-h-40 flex-col justify-end gap-1 rounded-2xl border border-dashed border-border-strong p-5">
        <h3 className="font-display text-lg">{label}</h3>
        <p className="text-sm text-muted">{invite}</p>
        <Link to="/biblioteca" className="text-sm text-accent hover:underline">
          Escolher na Biblioteca
        </Link>
      </li>
    );
  }
  const rating = itemRating(item);
  const facts = [
    STATUS_LABELS[item.status],
    item.playtimeSeconds > 0 ? formatDuration(item.playtimeSeconds) : null,
    rating !== null ? `nota ${formatGameRating(rating, item.masterpiece)}` : null,
  ].filter(Boolean);
  const art = item.bannerUrl ?? item.coverUrl;
  return (
    <li className="group relative isolate flex min-h-52 items-end gap-4 overflow-hidden rounded-2xl bg-surface-raised p-4 sm:min-h-64 sm:p-5">
      {art && (
        <img
          src={art}
          alt=""
          referrerPolicy="no-referrer"
          loading="lazy"
          className={
            item.bannerUrl
              ? 'absolute inset-0 -z-10 size-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105'
              : 'absolute inset-0 -z-10 size-full scale-125 object-cover blur-2xl'
          }
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-t from-black/90 via-black/50 to-black/10"
      />
      <CoverImage
        bare
        title={item.title}
        url={item.coverUrl}
        className="w-24 shrink-0 rounded-lg shadow-2xl shadow-black/70 sm:w-28"
      />
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="text-sm font-semibold text-gold">{label}</h3>
        <Link
          to={`/biblioteca/jogo/${item.userGameId}`}
          className="line-clamp-3 font-display text-xl leading-tight text-balance text-white after:absolute after:inset-0 hover:underline sm:text-2xl"
        >
          {item.title}
        </Link>
        <p className="text-sm text-white/80">{facts.join(' · ')}</p>
      </div>
    </li>
  );
}

/** Os jogos que representam a pessoa (ADR-090): vêm da missão atual, dos favoritos e das notas. */
export function GameShowcase({ items }: { items: LibraryItem[] }) {
  const { playing, favorite, unforgettable, others } = profileShowcase(items);
  return (
    <section aria-labelledby="titulo-jogos-perfil" className="flex flex-col gap-4">
      <h2 id="titulo-jogos-perfil" className="font-display text-2xl">
        Os jogos que me representam
      </h2>
      <ul className="grid gap-4 lg:grid-cols-3">
        <Slot
          label="Favorito"
          item={favorite}
          invite="Marque um jogo com a estrela e ele aparece aqui."
        />
        <Slot
          label="Inesquecível"
          item={unforgettable}
          invite="Entra aqui um jogo com nota 9 ou mais."
        />
        <Slot
          label="Jogando agora"
          item={playing}
          invite="Escolha a sua missão atual para mostrar o que está vivendo."
        />
      </ul>
      {others.length > 0 && (
        <ul
          aria-label="Outros favoritos"
          className="grid grid-cols-4 gap-2 sm:grid-cols-8 sm:gap-3 lg:max-w-4xl"
        >
          {others.map((item) => (
            <li key={item.userGameId}>
              <Link
                to={`/biblioteca/jogo/${item.userGameId}`}
                aria-label={item.title}
                title={item.title}
                className="block overflow-hidden rounded-lg transition-transform duration-200 motion-safe:hover:-translate-y-1"
              >
                <CoverImage bare title={item.title} url={item.coverUrl} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
