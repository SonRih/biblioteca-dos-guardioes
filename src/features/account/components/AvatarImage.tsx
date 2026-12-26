import { cn } from '../../../shared/cn';
import { CampaignRibbon } from '../../festive/CampaignRibbon';
import { initialsOf } from '../initials';
import { Lights } from '../../../shared/fx/Effects';
import { avatarBorderClass, avatarFrameArt, avatarFrameLights } from './avatar-borders';

const SIZES = {
  md: 'size-10 text-sm',
  lg: 'size-24 text-3xl',
  xl: 'size-28 text-4xl sm:size-40 sm:text-5xl',
};

interface AvatarImageProps {
  displayName: string;
  /** URL já autorizada; sem ela, avatar padrão com as iniciais. */
  url: string | null | undefined;
  size?: 'md' | 'lg' | 'xl';
  /** Borda equipada (`asset_ref`, ADR-054); desconhecida ou nula, sem borda. */
  border?: string | null | undefined;
}

function Picture({ displayName, url, size = 'md' }: AvatarImageProps) {
  if (url) {
    return (
      <img
        src={url}
        alt={`Foto de ${displayName}`}
        className={cn('shrink-0 rounded-full border border-border object-cover', SIZES[size])}
      />
    );
  }
  return (
    <span
      role="img"
      aria-label={`Avatar de ${displayName}`}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border border-accent/40 bg-accent/15 font-display text-accent',
        SIZES[size],
      )}
    >
      {initialsOf(displayName) || '?'}
    </span>
  );
}

/** Parte visual do avatar: foto ou iniciais, com a borda equipada e, em outubro e novembro, o laço. */
export function AvatarImage(props: AvatarImageProps) {
  return (
    <span className="relative inline-flex shrink-0">
      <Framed {...props} />
      <CampaignRibbon small={!props.size || props.size === 'md'} />
    </span>
  );
}

function Framed(props: AvatarImageProps) {
  const frame = avatarFrameArt(props.border);
  if (frame) {
    // A foto encolhe um pouco para a moldura caber quase no mesmo espaço.
    return (
      <span data-border={props.border} className="relative inline-flex shrink-0">
        <span className="inline-flex scale-[0.82]">
          <Picture {...props} />
        </span>
        <img
          src={frame}
          alt=""
          decoding="async"
          className="pointer-events-none absolute -inset-[15.5%] size-[131%] max-w-none"
        />
        {/* Na foto pequena do cabeçalho as luzes ficam acesas, sem piscar o tempo todo. */}
        <span className="pointer-events-none absolute -inset-[15.5%] size-[131%]">
          <Lights
            layers={avatarFrameLights(props.border)}
            still={!props.size || props.size === 'md'}
          />
        </span>
      </span>
    );
  }
  const ring = avatarBorderClass(props.border);
  if (!ring) {
    return <Picture {...props} />;
  }
  return (
    <span data-border={props.border} className={cn('inline-flex shrink-0 rounded-full', ring)}>
      <Picture {...props} />
    </span>
  );
}
