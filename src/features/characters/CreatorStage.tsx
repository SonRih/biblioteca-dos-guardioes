import type { CharacterLook } from '../../domain/characters/look';
import { cn } from '../../shared/cn';
import type { View } from './alto/camera';
import { CharacterFigure } from './CharacterFigure';
import { TurnStage } from './TurnButton';

/** Como ver: a câmera segue a parte que se mexe, fica no corpo inteiro, ou mostra os tamanhos usados no app. */
export type StageMode = 'perto' | 'corpo' | 'miniatura';
export const STAGE_MODES: Record<StageMode, string> = {
  perto: 'De perto',
  corpo: 'Corpo inteiro',
  miniatura: 'Miniaturas',
};

/** O personagem em 3D no centro do criador, ou nos tamanhos em que aparece no app. */
export function CreatorStage({
  look,
  mode,
  focus,
  name,
}: {
  look: CharacterLook;
  mode: StageMode;
  /** A parte que está sendo mexida. */
  focus: View;
  name: string;
}) {
  if (mode === 'miniatura') {
    return (
      <div className="flex size-full items-center justify-center gap-6 sm:gap-10">
        {[
          ['Salão', 'h-44 w-36 sm:h-64 sm:w-52'],
          ['Lista', 'size-20 sm:size-28'],
          ['Menu', 'size-11 sm:size-14'],
        ].map(([label, size]) => (
          <figure key={label} className="flex flex-col items-center gap-2 text-sm text-muted">
            <span
              className={cn('relative block overflow-hidden rounded-2xl bg-white/[0.06]', size)}
            >
              <CharacterFigure
                look={look}
                pose={label === 'Salão' ? 'pe' : 'rosto'}
                className={cn(
                  'absolute left-1/2 max-w-none -translate-x-1/2',
                  label === 'Salão' ? 'bottom-[2%] w-[100%]' : '-top-[6%] w-[128%]',
                )}
              />
            </span>
            <figcaption>{label}</figcaption>
          </figure>
        ))}
      </div>
    );
  }
  return (
    <div className="absolute inset-x-0 top-0 bottom-14 lg:top-10 lg:bottom-20">
      <div className="mx-auto aspect-[4/5] h-full">
        <TurnStage look={look} aside view={mode === 'perto' ? focus : 'corpo'} />
        <span className="sr-only">{name}</span>
      </div>
    </div>
  );
}
