import { useEffect, useRef, useState } from 'react';

import type { CharacterLook } from '../../domain/characters/look';
import { cn } from '../../shared/cn';
import { Lights } from '../../shared/fx/Effects';
import { Aura } from './Aura';
import { drawCharacter, lightLayers, POSE_SIZES, type CharacterPose } from './draw';

/** Uma vez perto da tela, continua valendo: rolar de volta não redesenha. */
function useNear(element: React.RefObject<HTMLElement | null>, wait: boolean): boolean {
  const [near, setNear] = useState(!wait || typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (near || !element.current) {
      return undefined;
    }
    const watcher = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
        }
      },
      { rootMargin: '300px' },
    );
    watcher.observe(element.current);
    return () => {
      watcher.disconnect();
    };
  }, [element, near]);
  return near;
}

/**
 * O personagem desenhado (ADR-092). É decoração: o nome da pessoa está sempre ao lado. Enquanto as
 * peças novas carregam, o desenho anterior continua na tela, sem piscar. Roupa com lâmpadas pisca, e
 * o efeito escolhido aparece em volta; nas miniaturas, as luzes ficam acesas e paradas, e as peças só
 * são baixadas quando a miniatura chega perto da tela.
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
  const near = useNear(canvas, scale < 1);
  const size = POSE_SIZES[pose];
  // A aparência é um objeto pequeno: comparar pelo conteúdo evita redesenhar à toa. O efeito fica
  // fora do desenho, então trocá-lo não redesenha.
  const key = JSON.stringify({ ...look, aura: null });
  useEffect(() => {
    let current = true;
    const element = canvas.current;
    if (element && near) {
      drawCharacter(element, JSON.parse(key) as CharacterLook, pose, () => current).catch(() => {
        // Sem rede para as peças: fica o desenho anterior (ou nada); o nome continua ao lado.
      });
    }
    return () => {
      current = false;
    };
  }, [key, pose, scale, near]);
  const [first, second] = lightLayers(look, pose);
  const lights = [...first, ...second];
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
      {near && lights.length > 0 && (
        <Lights layers={lights} still={!effects} pairs={first.length} />
      )}
      {effects && look.aura && <Aura kind={look.aura} />}
    </span>
  );
}
