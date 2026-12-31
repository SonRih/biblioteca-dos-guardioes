import praia from './arte/cena-virada.webp';
import lendario from '../../shared/arte/bau-lendario.webp';
import madeira from '../../shared/arte/bau-madeira.webp';
import ouro from '../../shared/arte/bau-ouro.webp';
import prata from '../../shared/arte/bau-prata.webp';
import { cn } from '../../shared/cn';
import { Particles } from '../../shared/fx/Effects';
import { useLiveEffects } from '../../shared/fx/prefs';
import { vars } from './motion';

/** Cada baú tem o seu cenário: cor do fundo, dos raios e do feixe de luz. */
const CHESTS = [
  { art: madeira, glow: '#5a3a1c', ray: 'rgb(255 214 150 / 0.13)', beam: '255 214 150' },
  { art: prata, glow: '#1a4b78', ray: 'rgb(150 214 255 / 0.15)', beam: '170 224 255' },
  { art: ouro, glow: '#8a2c14', ray: 'rgb(255 190 90 / 0.18)', beam: '255 206 120' },
  { art: lendario, glow: '#4a2396', ray: 'rgb(214 170 255 / 0.2)', beam: '255 226 160' },
] as const;

/** Sem tamanho (servidor antigo), o de ouro. */
const chestFor = (tier: number | null) => CHESTS[(tier ?? 3) - 1] ?? CHESTS[2];

type ChestState = 'closed' | 'charging' | 'open';

/**
 * A praia na noite da Virada, atrás do baú (ADR-125): os fogos continuam no céu, a luz baixa quando ele se abre e o feixe sai na cor
 * do baú.
 */
export function Shore({ tier, at }: { tier: number | null; at: string }) {
  const chest = chestFor(tier);
  const live = useLiveEffects();
  const open = at === 'card' || at === 'prize';
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className={cn(
          'absolute inset-0 origin-[50%_78%] transition-[scale] duration-[2200ms] ease-out',
          live && 'gift-push',
          at !== 'closed' && 'scale-120',
        )}
      >
        <img
          src={praia}
          alt=""
          className="absolute inset-0 size-full object-cover object-[50%_64%]"
        />
        <Particles kind="fogos" />
      </div>
      <div className="absolute inset-x-0 top-0 h-[46%] bg-gradient-to-b from-[#05061a] via-[#05061a]/60 via-45% to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-[26%] bg-gradient-to-t from-[#05061a] to-transparent" />
      <div
        className={cn(
          'absolute inset-0 bg-[#05061a] transition-opacity duration-700',
          open
            ? 'opacity-75'
            : at === 'charging'
              ? 'opacity-50'
              : at === 'done'
                ? 'opacity-90'
                : 'opacity-0',
        )}
      />
      {open && (
        <>
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(75% 60% at 50% 82%, ${chest.glow}, transparent 100%)`,
            }}
          />
          <div
            className="retro-rays absolute left-1/2 top-[80%] size-[170vmax] rounded-full"
            style={{ translate: '-50% -50%', ...vars({ '--ray': chest.ray }) }}
          />
          <div
            className="retro-beam absolute bottom-[14%] left-1/2 h-[90%] w-[min(120vw,64rem)] -translate-x-1/2"
            style={{
              background: `linear-gradient(to top, rgb(${chest.beam} / 0.45), rgb(${chest.beam} / 0.1) 60%, transparent)`,
              clipPath: 'polygon(42% 100%, 58% 100%, 100% 0, 0 0)',
            }}
          />
        </>
      )}
      <Particles kind="fagulha" amount={0.7} />
    </div>
  );
}

/** Baú 3D próprio (`scripts/arte/bau.py`): oito quadros numa tira, da tampa fechada à aberta. */
export function Chest({
  tier,
  state,
  className,
}: {
  tier: number | null;
  state: ChestState;
  className?: string;
}) {
  return (
    <div aria-hidden="true" data-chest={state} className={cn('relative aspect-square', className)}>
      <div className="absolute inset-x-[4%] bottom-[1%] h-[9%] rounded-[50%] bg-black/70 blur-md" />
      <div
        className={cn(
          'absolute inset-0',
          state === 'closed' && 'retro-box-idle',
          state === 'charging' && 'gift-charge',
        )}
      >
        <div
          className={cn('retro-chest size-full', state === 'open' && 'retro-chest-open')}
          style={{ backgroundImage: `url(${chestFor(tier).art})` }}
        />
      </div>
    </div>
  );
}
