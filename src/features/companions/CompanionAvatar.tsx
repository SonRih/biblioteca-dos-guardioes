import type { Companion } from '../../domain/companions/types';
import { cn } from '../../shared/cn';
import { CompanionBadge } from './CompanionBadge';
import { AutoTurn } from '../characters/AutoTurn';
import { CharacterFigure } from '../characters/CharacterFigure';
import { Pedestal } from '../characters/Pedestal';
import { standOf } from '../characters/stands';
import { heroLook } from './figures';
import { useCompanionPhotoUrl, useCompanions } from './use-companions';

const SIZES = {
  sm: 'size-9',
  md: 'size-16',
} as const;

/**
 * Foto do herói (Fase 14.4B). Sem foto, ou enquanto a URL não chega, fica o selo com
 * a inicial (ou o ícone) na cor escolhida. A foto é só do dono (ADR-079).
 */
export function CompanionAvatar({
  companion,
  size = 'sm',
  className,
}: {
  companion: Pick<Companion, 'name' | 'icon' | 'color' | 'photoPath'>;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const url = useCompanionPhotoUrl(companion.photoPath);
  if (companion.photoPath && url.data) {
    return (
      <img
        src={url.data}
        alt={`Foto de ${companion.name}`}
        loading="lazy"
        decoding="async"
        className={cn('shrink-0 rounded-full border-2 object-cover', SIZES[size], className)}
        style={{ borderColor: companion.color ?? 'var(--color-border-strong)' }}
      />
    );
  }
  return (
    <CompanionBadge
      companion={companion}
      className={cn(SIZES[size], size === 'md' && 'text-2xl', className)}
    />
  );
}

/**
 * Retrato grande do herói (Fase 14.4C; personagens em 25/12, ADR-092). O personagem montado vale
 * mais que a foto; sem os dois, o modelo dele, em pé e sem moldura, com uma luz na cor do herói atrás.
 */
export function CompanionPortrait({
  companion,
  pedestal,
  turning = false,
  className,
}: {
  companion: Pick<Companion, 'id' | 'name' | 'color' | 'photoPath' | 'look' | 'pose'>;
  /** Nível de parceria: em pé no pedestal dele, com o aro na cor do herói (ADR-096). */
  pedestal?: number;
  /** Em 3D, girando devagar (só o destaque do Salão). */
  turning?: boolean;
  className?: string;
}) {
  const url = useCompanionPhotoUrl(companion.photoPath);
  const list = useCompanions();
  const color = companion.color ?? '#d97706';
  const onStand = pedestal !== undefined;
  const look = heroLook(companion, list.data ?? []);
  if (!companion.look && companion.photoPath && url.data) {
    return (
      <div className={cn('relative aspect-[4/5] w-full', className)}>
        <img
          src={url.data}
          alt={`Foto de ${companion.name}`}
          loading="lazy"
          decoding="async"
          className="size-full rounded-2xl object-cover [mask-image:linear-gradient(black_80%,transparent)]"
        />
      </div>
    );
  }
  return (
    <div
      className={cn(
        'relative aspect-[4/5] w-full',
        onStand && (turning ? 'mb-20' : 'mb-6'),
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-x-[4%] top-[14%] aspect-square rounded-full blur-2xl',
          onStand ? 'opacity-20' : 'opacity-45',
        )}
        style={{ backgroundColor: color }}
      />
      {/* Sombra no chão: o boneco fica em pé, não solto. */}
      {onStand ? (
        <Pedestal
          level={Math.max(1, pedestal)}
          color={color}
          stand={standOf(look)}
          className="top-[73%] w-[112%]"
        />
      ) : (
        <span
          aria-hidden="true"
          className="absolute inset-x-[16%] bottom-[3%] h-[8%] rounded-[50%] bg-black/70 blur-md"
        />
      )}
      {turning ? (
        <AutoTurn look={look}>
          <CharacterFigure
            look={look}
            pose={companion.pose ?? 'pe'}
            className="relative size-full"
          />
        </AutoTurn>
      ) : (
        <CharacterFigure
          look={look}
          pose={companion.pose ?? 'pe'}
          className="relative size-full object-contain transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.04]"
        />
      )}
    </div>
  );
}
