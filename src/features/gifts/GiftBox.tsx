import { cn } from '../../shared/cn';
import { useLiveEffects } from '../../shared/fx/prefs';
import type { GiftArt } from './gift-art';

/** `empty`: já aberta, sem a tampa por perto. */
export type GiftBoxState = 'closed' | 'charging' | 'open' | 'empty';

/** A caixa em duas peças alinhadas (`scripts/arte/natal.py`): espera, puxa a luz para dentro, e a tampa voa. */
export function GiftBox({
  art,
  state,
  className,
}: {
  art: GiftArt['box'];
  state: GiftBoxState;
  className?: string;
}) {
  const live = useLiveEffects();
  return (
    // `contain` faz da caixa a referência das camadas, sem disputar o `position` de quem usa.
    <div
      aria-hidden="true"
      data-caixa={state}
      className={cn('aspect-square [contain:layout]', className)}
    >
      <div className="absolute inset-x-[16%] bottom-[12%] h-[9%] rounded-[50%] bg-black/55 blur-md" />
      <div
        className={cn(
          'absolute inset-0',
          live && state === 'closed' && 'gift-idle',
          live && state === 'charging' && 'gift-charge',
        )}
      >
        <img src={art.body} alt="" className="absolute inset-0 size-full" />
        {state !== 'closed' && (
          <span
            className={cn(
              'absolute left-1/2 top-[44%] h-[34%] w-[80%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] mix-blend-screen blur-xl',
              'bg-[radial-gradient(closest-side,#fff3c8,#ffc862_45%,transparent)]',
              state === 'charging' ? 'gift-seam' : 'gift-glow',
            )}
          />
        )}
        {state !== 'empty' && (
          <img
            src={art.lid}
            alt=""
            className={cn(
              'absolute inset-0 size-full',
              state === 'open' && (live ? 'gift-lid' : 'opacity-0'),
            )}
          />
        )}
      </div>
    </div>
  );
}
