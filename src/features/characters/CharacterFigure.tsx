import { useEffect, useMemo, useRef, useState } from 'react';

import { petOf, pictured, type CharacterLook } from '../../domain/characters/look';
import { cn } from '../../shared/cn';
import { Aura } from './Aura';
import { photoPlace } from './aura/caixa';
import { useCloudColor } from './cloud';
import { nearestPhoto, readyPhoto, shadowPhoto } from './photos';
import { frameOf, picture, pictureNow, POSE_SIZES, showsPet, type CharacterPose } from './pictures';

/** Uma vez perto da tela, continua valendo: rolar de volta não pede de novo. */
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

/** A foto desta aparência: a que veio com o app, a guardada no aparelho ou uma nova. */
function usePhoto(look: CharacterLook, pose: CharacterPose, wanted: boolean) {
  const cloud = useCloudColor();
  // A aparência é um objeto pequeno: comparar pelo conteúdo evita fotografar à toa.
  const key = JSON.stringify([pictured(look, showsPet(pose)), pose, cloud]);
  const ready = readyPhoto(look, pose) ?? pictureNow(look, pose);
  const [shown, setShown] = useState<{ key: string; url: string | null } | null>(null);
  useEffect(() => {
    if (ready || !wanted) return undefined;
    let current = true;
    const [wish] = JSON.parse(key) as [CharacterLook];
    picture(wish, pose).then(
      (url) => {
        if (current) setShown({ key, url });
      },
      () => {
        if (current) setShown({ key, url: nearestPhoto(wish, pose) });
      },
    );
    return () => {
      current = false;
    };
  }, [key, pose, ready, wanted]);
  // Enquanto a nova não sai, a anterior continua na tela, sem piscar.
  return ready ?? shown?.url ?? null;
}

/**
 * O personagem em foto (ADR-122). É decoração: o nome da pessoa está sempre ao lado. A foto é tirada uma vez pelo mesmo motor do
 * 3D e fica guardada no aparelho; até ela sair, uma sombra segura o lugar. Em destaque, a pessoa respira e o efeito escolhido
 * aparece em volta.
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
  /** Menor que 1 nas miniaturas: só pedem a foto quando chegam perto da tela. */
  scale?: number;
  effects?: boolean;
  className?: string;
}) {
  const frame = useRef<HTMLSpanElement>(null);
  const near = useNear(frame, scale < 1);
  const url = usePhoto(look, pose, near);
  const size = POSE_SIZES[pose];
  const standing = pose === 'pe' || pose === 'vitoria';
  const alive = effects && standing;
  usePausedAway(frame, alive);
  const rides = petOf(look)?.ride ?? false;
  const place = useMemo(
    () => (alive && url ? photoPlace(url, frameOf(url), rides) : null),
    [alive, url, rides],
  );
  const shadow = url ? null : shadowPhoto(look, pose);
  return (
    // `contain` faz da moldura a referência das camadas, sem disputar o `position` de quem usa.
    <span
      ref={frame}
      aria-hidden="true"
      data-boneco={look.outfit}
      data-aura={look.aura ?? undefined}
      data-foto={url ? '' : undefined}
      className={cn('block isolate [contain:layout]', className)}
      style={{ aspectRatio: `${String(size.width)} / ${String(size.height)}` }}
    >
      <span
        className={cn('absolute inset-0', alive && 'vivo')}
        style={alive ? { animationDelay: breathDelay(look.outfit) } : undefined}
      >
        {url && (
          <img
            src={url}
            alt=""
            draggable={false}
            decoding="async"
            className="absolute inset-0 size-full"
          />
        )}
        {shadow && (
          <img
            src={shadow}
            alt=""
            draggable={false}
            className="absolute inset-0 size-full opacity-35 brightness-0"
          />
        )}
      </span>
      {/* Sentado no quarto, sem efeito: ele nasce do chão, sob os pés de quem está em pé (ADR-119). */}
      {place && <Aura look={look} place={place} />}
    </span>
  );
}
