import { useEffect, useRef, useState } from 'react';

import {
  closedSkin,
  collectionStep,
  showpiece,
  type CharacterLook,
} from '../../domain/characters/look';
import { cn } from '../../shared/cn';
import { Lights } from '../../shared/fx/Effects';
import { Aura } from './Aura';
import { useCloudColor } from './cloud';
import {
  drawCharacter,
  hasBack,
  lightLayers,
  POSE_SIZES,
  type CharacterPose,
  type Part,
} from './draw';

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

/** Enquanto está fora da tela, o que se move sozinho para (ADR-116). */
function usePausedAway(element: React.RefObject<HTMLElement | null>, moving: boolean) {
  useEffect(() => {
    const target = element.current;
    if (!moving || !target || typeof IntersectionObserver === 'undefined') return undefined;
    const watcher = new IntersectionObserver((entries) => {
      target.toggleAttribute('data-parado', !entries.some((entry) => entry.isIntersecting));
    });
    watcher.observe(target);
    return () => {
      watcher.disconnect();
      target.removeAttribute('data-parado');
    };
  }, [element, moving]);
}

/** Cada um respira no seu tempo: numa prateleira, ninguém sobe e desce junto. */
const breathDelay = (outfit: string) =>
  `-${String((outfit.length * 13 + outfit.charCodeAt(0) * 7) % 42)}00ms`;

/** Uma tela do desenho: inteiro ou só uma parte dele. */
function Sheet({
  look,
  pose,
  scale,
  near,
  part,
  className,
}: {
  look: CharacterLook;
  pose: CharacterPose;
  scale: number;
  near: boolean;
  part: Part;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = POSE_SIZES[pose];
  const cloud = useCloudColor();
  // A aparência é um objeto pequeno: comparar pelo conteúdo evita redesenhar à toa. O efeito e o
  // pedestal ficam fora do desenho, então trocá-los não redesenha.
  const key = JSON.stringify({ ...look, aura: null, stand: null });
  useEffect(() => {
    let current = true;
    const element = canvas.current;
    if (element && near) {
      drawCharacter(element, JSON.parse(key) as CharacterLook, pose, () => current, part).catch(
        () => {
          // Sem rede para as peças: fica o desenho anterior (ou nada); o nome continua ao lado.
        },
      );
    }
    return () => {
      current = false;
    };
  }, [key, pose, scale, near, part, cloud]);
  return (
    <canvas
      ref={canvas}
      width={Math.round(size.width * scale)}
      height={Math.round(size.height * scale)}
      className={cn('absolute inset-0 size-full', className)}
    />
  );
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
  effects = scale === 1 && pose !== 'rosto',
  className,
}: {
  look: CharacterLook;
  pose?: CharacterPose;
  /** Menor que 1 nas miniaturas: menos pontos para desenhar. */
  scale?: number;
  effects?: boolean;
  className?: string;
}) {
  const frame = useRef<HTMLSpanElement>(null);
  const near = useNear(frame, scale < 1);
  const size = POSE_SIZES[pose];
  const standing = pose === 'pe' || pose === 'vitoria';
  // Em destaque, a pessoa respira, e a capa e o cabelo comprido balançam em tela própria (ADR-116).
  const alive = effects && standing;
  usePausedAway(frame, alive);
  // Na lendária e na skin de festa, também o que flutua e o fundo.
  const show = alive ? showpiece(look) : null;
  const aura = look.aura ?? show ?? closedSkin(look);
  const step = alive && !look.aura ? collectionStep(look) : null;
  const layer = { look, pose, scale, near };
  const behind = alive && hasBack(look);
  const [first, second] = lightLayers(look, pose);
  const lights = [...first, ...second];
  return (
    // `contain` faz da moldura a referência das camadas, sem disputar o `position` de quem usa.
    <span
      ref={frame}
      aria-hidden="true"
      data-boneco={look.outfit}
      data-aura={look.aura ?? undefined}
      className={cn('block isolate [contain:layout]', className)}
      style={{ aspectRatio: `${String(size.width)} / ${String(size.height)}` }}
    >
      {show && look.stage === 'tres' && <Sheet {...layer} part="fundo" className="lenda-fundo" />}
      {show && <Sheet {...layer} part="solto" className={`lenda-solta lenda-${show}`} />}
      <span
        className={cn('absolute inset-0', alive && 'vivo')}
        style={alive ? { animationDelay: breathDelay(look.outfit) } : undefined}
      >
        {behind && <Sheet {...layer} part="tras" className="vivo-tras" />}
        <Sheet {...layer} part={alive ? 'corpo' : 'tudo'} />
        {near && lights.length > 0 && (
          <Lights layers={lights} still={!effects} pairs={first.length} />
        )}
      </span>
      {/* Sentado no quarto, sem efeito: ele nasce do chão, sob os pés de quem está em pé (ADR-119). */}
      {alive && aura && <Aura kind={aura} />}
      {step && <Aura kind={step.legend} grade={step.epic ? 'epica' : 'rara'} />}
    </span>
  );
}
