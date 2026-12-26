import { useEffect, useRef } from 'react';

import type { CharacterLook } from '../../domain/characters/look';
import { cn } from '../../shared/cn';
import { Lights, Particles } from '../../shared/fx/Effects';
import { drawCharacter, lightLayers, POSE_SIZES, type CharacterPose } from './draw';

/**
 * O efeito em volta do personagem (ADR-095): um clarão atrás, o chão gelado e as partículas na
 * frente, sumindo nas bordas.
 */
function Aura({ look }: { look: CharacterLook }) {
  if (look.aura !== 'neve') {
    return null;
  }
  return (
    <>
      <span className="pointer-events-none absolute inset-x-[2%] top-[4%] -z-10 aspect-square rounded-full bg-[radial-gradient(closest-side,rgb(140_212_255/0.62),rgb(80_160_255/0.24)_58%,transparent)]" />
      <span className="pointer-events-none absolute inset-x-[4%] bottom-[-4%] -z-10 h-[17%] rounded-[50%] bg-[radial-gradient(closest-side,rgb(236_249_255/0.95),rgb(140_212_255/0.5)_52%,transparent)]" />
      <span className="pointer-events-none absolute -inset-x-[16%] -inset-y-[6%] [mask-image:radial-gradient(closest-side,black_66%,transparent)]">
        <Particles kind="neve" amount={2.6} size={1.7} />
        <Particles kind="brilho" amount={0.9} size={0.8} />
      </span>
    </>
  );
}

/**
 * O personagem desenhado (ADR-092). É decoração: o nome da pessoa está sempre ao lado. Enquanto as
 * peças novas carregam, o desenho anterior continua na tela, sem piscar. Roupa com lâmpadas pisca, e
 * o efeito escolhido aparece em volta; nas miniaturas, as luzes ficam acesas e paradas.
 */
export function CharacterFigure({
  look,
  pose = 'pe',
  scale = 1,
  effects = scale === 1,
  className,
}: {
  look: CharacterLook;
  pose?: CharacterPose;
  /** Menor que 1 nas miniaturas: menos pontos para desenhar. */
  scale?: number;
  effects?: boolean;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = POSE_SIZES[pose];
  // A aparência é um objeto pequeno: comparar pelo conteúdo evita redesenhar à toa. O efeito fica
  // fora do desenho, então trocá-lo não redesenha.
  const key = JSON.stringify({ ...look, aura: null });
  useEffect(() => {
    let current = true;
    const element = canvas.current;
    if (element) {
      drawCharacter(element, JSON.parse(key) as CharacterLook, pose, () => current).catch(() => {
        // Sem rede para as peças: fica o desenho anterior (ou nada); o nome continua ao lado.
      });
    }
    return () => {
      current = false;
    };
  }, [key, pose, scale]);
  const lights = lightLayers(look, pose);
  return (
    // `contain` faz da moldura a referência das camadas, sem disputar o `position` de quem usa.
    <span
      aria-hidden="true"
      data-boneco={look.outfit}
      data-aura={look.aura ?? undefined}
      className={cn('block isolate [contain:layout]', className)}
      style={{ aspectRatio: `${String(size.width)} / ${String(size.height)}` }}
    >
      <canvas
        ref={canvas}
        width={Math.round(size.width * scale)}
        height={Math.round(size.height * scale)}
        className="absolute inset-0 size-full"
      />
      {lights.length > 0 && <Lights layers={lights} still={!effects} pairs={lights.length / 2} />}
      {effects && <Aura look={look} />}
    </span>
  );
}
