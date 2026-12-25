import type { LibraryItem } from '../../domain/library/library';
import { lifetimeStyle, profileAttributes } from '../../domain/stats/player-style';
import type { Overview } from '../../domain/stats/types';
import { STYLE_ART } from '../progress/style-art';

/**
 * Ficha do Guardião (ADR-090): o estilo com o emblema e quatro proporções reais da biblioteca. A
 * conta fica escrita embaixo de cada barra; não é nota nem medida de habilidade.
 */
export function GuardianSheet({
  items,
  completions,
}: {
  items: LibraryItem[];
  completions: Overview['completions'] | undefined;
}) {
  const style = lifetimeStyle(items, completions);
  const attributes = profileAttributes(items, completions);
  if (!style) {
    return null;
  }
  return (
    <section
      aria-labelledby="titulo-ficha"
      className="grid items-center gap-x-8 gap-y-6 rounded-2xl border border-border bg-[radial-gradient(ellipse_60%_100%_at_15%_55%,rgb(240_166_58/0.16),transparent_70%)] p-5 sm:p-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]"
    >
      <div className="flex flex-col items-center text-center">
        <h2 id="titulo-ficha" className="text-muted">
          Meu estilo de jogador
        </h2>
        <img
          src={STYLE_ART[style.key]}
          alt=""
          width={640}
          height={512}
          loading="lazy"
          className="w-56 sm:w-64"
        />
        <p className="font-display text-3xl sm:text-4xl">{style.name}</p>
        <p className="mt-1 text-balance">{style.motto}</p>
        <p className="mt-2 text-sm text-balance text-muted">{style.reason}</p>
      </div>
      <ul className="flex flex-col gap-5">
        {attributes.map((attribute) => {
          const value = `${String(Math.round(attribute.value * 100))}%`;
          return (
            <li key={attribute.key} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-display text-lg">{attribute.label}</h3>
                <span className="font-display text-xl text-accent tabular-nums">{value}</span>
              </div>
              <div
                aria-hidden="true"
                className="h-2.5 overflow-hidden rounded-full bg-surface-raised"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-accent to-gold"
                  style={{ width: value }}
                />
              </div>
              <p className="text-sm text-muted">{attribute.detail}.</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
