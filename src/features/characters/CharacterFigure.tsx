import { useEffect, useRef } from 'react';

import type { CharacterLook } from '../../domain/characters/look';
import { cn } from '../../shared/cn';
import { drawCharacter, POSE_SIZES, type CharacterPose } from './draw';

/**
 * O personagem desenhado (ADR-092). É decoração: o nome da pessoa está sempre ao lado. Enquanto as
 * peças novas carregam, o desenho anterior continua na tela, sem piscar.
 */
export function CharacterFigure({
  look,
  pose = 'pe',
  scale = 1,
  className,
}: {
  look: CharacterLook;
  pose?: CharacterPose;
  /** Menor que 1 nas miniaturas: menos pontos para desenhar. */
  scale?: number;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = POSE_SIZES[pose];
  // A aparência é um objeto pequeno: comparar pelo conteúdo evita redesenhar à toa.
  const key = JSON.stringify(look);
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
  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      data-boneco={look.outfit}
      width={Math.round(size.width * scale)}
      height={Math.round(size.height * scale)}
      className={cn('block', className)}
    />
  );
}
