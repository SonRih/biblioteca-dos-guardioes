import type { ReactNode, Ref } from 'react';

import { cn } from '../../shared/cn';
import { Button } from '../../shared/ui/Button';
import { CharacterFigure } from '../characters/CharacterFigure';
import type { GiftOwner } from './items';

interface ActionProps {
  onClick: () => void;
  children: ReactNode;
}

/** O botão que abre. */
export function OpenButton({ loading, onClick, children }: ActionProps & { loading: boolean }) {
  return (
    <Button
      className="h-14 rounded-xl px-8 text-lg font-semibold shadow-lg shadow-black/30 sm:text-xl"
      loading={loading}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

/** Quem já abriu vai direto ao que ganhou. */
export function ReviewButton({ onClick, children }: ActionProps) {
  return (
    <button
      type="button"
      className="inline-flex h-14 items-center justify-center rounded-lg border border-white/40 bg-black/70 px-5 font-semibold text-white hover:border-white/80"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** A chegada: a pessoa ao lado do que vai abrir, em frente à cena. */
export function Arrival({
  title,
  text,
  owner,
  waiting,
  box,
  container,
  children,
}: {
  title: string;
  text: ReactNode;
  owner: GiftOwner;
  /** Ainda fechado: o texto e os botões aparecem. */
  waiting: boolean;
  /** Onde a luz entra. */
  box: Ref<HTMLDivElement>;
  /** A caixa ou o baú. */
  container: ReactNode;
  /** Os botões. */
  children: ReactNode;
}) {
  return (
    <div className="relative mx-auto flex w-full max-w-6xl grow flex-col items-center text-center">
      {/* Tela bem larga: o título vai para a esquerda, sobre uma sombra, e o meio da cena fica livre. */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none fixed inset-y-0 left-0 hidden w-[56vw] bg-gradient-to-r from-[#03040c]/85 via-[#03040c]/50 to-transparent transition-opacity duration-300 wide:block',
          !waiting && 'opacity-0',
        )}
      />
      <div
        className={cn(
          'transition-opacity duration-300 wide:fixed wide:left-[5vw] wide:top-[15vh] short:top-[4.75rem] wide:w-[28vw] wide:text-left',
          !waiting && 'opacity-0',
        )}
      >
        <h1 className="font-display text-4xl text-balance text-white [text-shadow:0_2px_24px_rgb(0_0_0/0.8)] sm:text-6xl 2xl:text-7xl wide:text-[min(4.5rem,11vh)]">
          {title}
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-balance text-white [text-shadow:0_1px_10px_rgb(0_0_0/0.9)] sm:mt-3 sm:text-xl wide:mx-0 wide:text-[clamp(0.875rem,2.4vh,1.25rem)]">
          {text}
        </p>
      </div>
      <div className="mt-auto flex items-end justify-center pt-4">
        <CharacterFigure
          look={waiting ? owner.look : { ...owner.look, mouth: 'dentes' }}
          className="z-10 -mr-[8vh] h-[min(38vh,36rem)] shrink-0 drop-shadow-[0_14px_14px_rgb(10_24_44/0.45)] lg:-mr-[1vh]"
        />
        <div ref={box} className="-mb-[4vh] shrink-0">
          {container}
        </div>
      </div>
      <div
        className={cn(
          'relative z-10 mt-5 flex flex-wrap justify-center gap-3 transition-opacity duration-300',
          !waiting && 'opacity-0',
        )}
      >
        {children}
      </div>
    </div>
  );
}
