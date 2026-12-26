import {
  missingLabel,
  PARTNERSHIP_TIERS,
  partnershipLevel,
} from '../../domain/companions/partnership';
import { cn } from '../../shared/cn';
import { Pedestal } from '../characters/Pedestal';
import { roomArt } from './rooms';

/** O pedestal de cada nível, na ordem das faixas. */
const PEDESTALS = ['de pedra', 'de bronze', 'de aço', 'de mármore', 'de cristal'] as const;

/**
 * A amizade inteira de uma vez (26/12): as cinco salas, o que já foi alcançado e o que falta. Vem só da
 * contagem de jogos zerados juntos; nada aqui é escolhido ou guardado.
 */
export function FriendshipPath({ games, color }: { games: number; color: string | null }) {
  const { next, missing } = partnershipLevel(games);
  return (
    <section aria-labelledby="titulo-amizade" className="flex flex-col gap-3">
      <div>
        <h2 id="titulo-amizade" className="font-display text-xl">
          Caminho da amizade
        </h2>
        <p className="text-sm text-muted">
          {next
            ? `Cada nível muda a sala e o pedestal. Para ${next.label}, ${missingLabel(missing)}.`
            : 'Vocês chegaram ao nível mais alto.'}
        </p>
      </div>
      <ol className="grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {PARTNERSHIP_TIERS.map((tier, index) => {
          const reached = games >= tier.min;
          const current = reached && games < (PARTNERSHIP_TIERS[index + 1]?.min ?? Infinity);
          return (
            <li
              key={tier.label}
              aria-current={current ? 'step' : undefined}
              className={cn(
                'flex overflow-hidden rounded-xl border bg-surface sm:flex-col',
                current ? 'border-accent' : 'border-border',
              )}
            >
              <span className="relative block aspect-[5/3] w-2/5 shrink-0 overflow-hidden bg-background sm:w-full">
                <img
                  src={roomArt(index + 1).room}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className={cn('size-full object-cover', !reached && 'opacity-35 grayscale')}
                />
                <span
                  className={cn('absolute inset-x-[33%] bottom-0 h-0', !reached && 'opacity-60')}
                >
                  <Pedestal
                    level={index + 1}
                    color={color ?? undefined}
                    className="bottom-1 top-auto"
                  />
                </span>
              </span>
              <span className="flex flex-col justify-center gap-0.5 p-3 text-sm">
                <strong className={cn('font-semibold', current && 'text-accent')}>
                  {tier.label}
                </strong>
                <span className="text-muted">
                  {tier.min === 1 ? '1 jogo junto' : `${String(tier.min)} jogos juntos`}
                </span>
                <span className={cn(!reached && 'text-muted')}>Pedestal {PEDESTALS[index]}</span>
                <span className="text-muted">
                  {current ? 'Vocês estão aqui' : reached ? 'Conquistado' : 'Ainda não'}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
