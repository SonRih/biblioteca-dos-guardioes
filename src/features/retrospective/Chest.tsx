import lendario from '../../shared/arte/bau-lendario.webp';
import madeira from '../../shared/arte/bau-madeira.webp';
import ouro from '../../shared/arte/bau-ouro.webp';
import prata from '../../shared/arte/bau-prata.webp';
import { cn } from '../../shared/cn';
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

type ChestState = 'closed' | 'opening' | 'open';

/** Cenário atrás do baú: brilho na cor dele, raios girando e faíscas subindo. */
export function ChestBackdrop({ tier, open }: { tier: number | null; open: boolean }) {
  const chest = chestFor(tier);
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(75% 70% at 50% ${open ? '78%' : '46%'}, ${chest.glow} 0%, transparent 100%)`,
        }}
      />
      <div
        className="retro-rays absolute left-1/2 size-[170vmax] rounded-full"
        style={{
          top: open ? '78%' : '46%',
          translate: '-50% -50%',
          ...vars({ '--ray': chest.ray }),
        }}
      />
      {open && (
        <div
          className="retro-beam absolute bottom-[18%] left-1/2 h-[90%] w-[min(120vw,64rem)] -translate-x-1/2"
          style={{
            background: `linear-gradient(to top, rgb(${chest.beam} / 0.55), rgb(${chest.beam} / 0.12) 60%, transparent)`,
            clipPath: 'polygon(42% 100%, 58% 100%, 100% 0, 0 0)',
          }}
        />
      )}
      {Array.from({ length: 26 }, (_, index) => (
        <span
          key={index}
          className="retro-ember absolute bottom-0 rounded-full"
          style={{
            left: `${String((index * 37 + 9) % 100)}%`,
            width: 3 + (index % 3) * 2,
            height: 3 + (index % 3) * 2,
            backgroundColor: `rgb(${chest.beam} / 0.8)`,
            ...vars({
              '--d': `${String(-((index * 613) % 9000))}ms`,
              '--x': `${String(((index * 29) % 80) - 40)}px`,
            }),
          }}
        />
      ))}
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
          state === 'opening' && 'retro-box-shake',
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
