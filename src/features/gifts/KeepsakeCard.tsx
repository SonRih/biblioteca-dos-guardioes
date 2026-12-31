import { keepsakeLines } from '../../domain/wardrobe/keepsake';
import type { Keepsake } from '../../domain/wardrobe/wardrobe';
import { cn } from '../../shared/cn';
import { Lights, Particles } from '../../shared/fx/Effects';
import { formatDayMonth } from '../../shared/format';
import { keepsakeArt, type GiftArt } from './gift-art';

/** O lado da imagem, com a borda de papel. */
export function KeepsakeCover({ assetRef, className }: { assetRef: string; className?: string }) {
  const art = keepsakeArt(assetRef);
  if (!art) {
    return null;
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        'block rounded-md bg-[#f7f1e3] p-2 shadow-xl shadow-black/50 [&>span]:rounded-sm',
        className,
      )}
    >
      <Picture art={art} />
    </span>
  );
}

function Picture({ art, className }: { art: GiftArt; className?: string }) {
  return (
    <span className={cn('relative isolate block size-full overflow-hidden', className)}>
      <img
        src={art.scene}
        alt=""
        className="absolute inset-0 size-full object-cover object-[50%_38%]"
      />
      <Lights layers={art.lights} className="object-cover object-[50%_38%]" />
      <Particles kind={art.particles} />
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#04101f] to-transparent px-3 pb-2.5 pt-10 text-left font-display text-xl text-white sm:text-2xl">
        {art.greeting}
      </span>
    </span>
  );
}

/**
 * Cartão-postal com um retrato da jornada (ADR-095): de um lado a cena da festa, do outro o que a
 * biblioteca guardava no dia em que a pessoa abriu o presente. O texto não muda depois.
 */
export function KeepsakeCard({
  assetRef,
  keepsake,
  name,
  className,
}: {
  assetRef: string;
  keepsake: Keepsake | null;
  /** Para quem é. */
  name: string;
  className?: string;
}) {
  const art = keepsakeArt(assetRef);
  if (!art) {
    return null;
  }
  return (
    <article
      aria-label={art.card.title}
      style={{ color: art.card.ink }}
      className={cn(
        'grid overflow-hidden rounded-lg bg-[#f7f1e3] p-2.5 text-left shadow-2xl shadow-black/60 sm:grid-cols-[minmax(0,6fr)_minmax(0,7fr)] sm:p-3.5',
        className,
      )}
    >
      <Picture art={art} className="h-[17vh] min-h-24 rounded sm:h-auto sm:min-h-72" />
      <div className="relative flex flex-col gap-2 p-3 pt-4 text-[0.9375rem] leading-snug sm:gap-2.5 sm:p-6 sm:text-base">
        {/* Selo: a caixa do presente, com o ano. */}
        <span
          aria-hidden="true"
          style={{ backgroundColor: art.card.stamp, outlineColor: art.card.stamp }}
          className="absolute right-2 top-3 flex w-14 rotate-3 flex-col items-center border-[3px] border-dotted border-[#f7f1e3] pb-1 text-white outline-2 sm:right-4 sm:top-4 sm:w-16"
        >
          <span className="relative block aspect-square w-full">
            <img src={art.box.body} alt="" className="absolute inset-0 size-full" />
            <img src={art.box.lid} alt="" className="absolute inset-0 size-full" />
          </span>
          <span className="-mt-1.5 text-xs font-semibold">{art.card.year}</span>
        </span>
        <p className="max-w-[70%] font-display text-xl leading-tight sm:text-2xl">Para {name}</p>
        {keepsake && (
          <p className="max-w-[70%] text-sm" style={{ color: art.card.faint }}>
            {formatDayMonth(keepsake.on)} de {keepsake.on.slice(0, 4)}
          </p>
        )}
        <div
          className={cn('mt-2 flex flex-col gap-1.5 sm:mt-4 sm:gap-2', !keepsake && 'max-w-[70%]')}
        >
          {(keepsake ? keepsakeLines(keepsake) : [art.card.blank]).map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        <p className="mt-auto pt-2 text-sm" style={{ color: art.card.faint }}>
          Biblioteca dos Guardiões
        </p>
      </div>
    </article>
  );
}
