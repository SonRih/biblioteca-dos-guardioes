import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router';

import type { FestiveTheme } from '../../domain/festive/theme';
import { cn } from '../../shared/cn';
import { Lights, Particles } from '../../shared/fx/Effects';
import arraial from '../companions/arte/sala-arraial.webp';
import brinquedos from '../companions/arte/sala-brinquedos.webp';
import cabra from '../companions/arte/sala-cabra.webp';
import carnaval from '../companions/arte/sala-carnaval.webp';
import folclore from '../companions/arte/sala-folclore.webp';
import halloween from '../companions/arte/sala-halloween.webp';
import pascoa from '../companions/arte/sala-pascoa.webp';
import arvore from './arte/arvore.webp';
import arvoreLuz1 from './arte/arvore-luz-1.webp';
import arvoreLuz2 from './arte/arvore-luz-2.webp';
import azevinho from './arte/azevinho.webp';
import festao from './arte/festao.webp';
import festaoLuz1 from './arte/festao-luz-1.webp';
import festaoLuz2 from './arte/festao-luz-2.webp';
import gorro from './arte/gorro.webp';
import noel from './arte/noel.webp';
import { useFestiveTheme } from './use-festive';

/** Festas discretas: só o varal do alto, o mesmo que enfeita a sala do Salão naquela festa. */
const GARLANDS: Record<Exclude<FestiveTheme, 'natal'>, string> = {
  arraial,
  brinquedos,
  cabra,
  carnaval,
  folclore,
  halloween,
  pascoa,
};

/**
 * Enfeites em volta do conteúdo, em todas as páginas com menu (ADR-103). Só desenho: nada recebe toque nem é
 * lido em voz alta. O Natal tem festão, azevinho, pinheiro e neve caindo; as outras festas, o varal.
 */
export function FestiveDecor() {
  const theme = useFestiveTheme();
  // A festa inteira é no Início; nas outras telas o enfeite recua para não disputar com o conteúdo (ADR-115).
  const home = useLocation().pathname === '/';
  // A neve em cima dos cartões é CSS (`.festa-neve`), ligada por este atributo.
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (theme) root.dataset.festa = theme;
    return () => {
      delete root.dataset.festa;
    };
  }, [theme]);
  if (!theme) return null;
  if (theme !== 'natal') {
    return (
      <div aria-hidden="true" className="pointer-events-none relative h-0">
        <div
          className={cn(
            'absolute inset-x-0 top-0 mx-auto aspect-[2000/170] overflow-hidden [mask-image:linear-gradient(black_80%,transparent)] lg:z-10 lg:aspect-[2000/300]',
            home ? 'w-full max-w-[52rem] lg:w-[46%]' : 'w-3/5 max-w-[30rem] opacity-60 lg:w-[24%]',
          )}
        >
          <img src={GARLANDS[theme]} alt="" className="absolute inset-x-0 top-0 w-full" />
        </div>
      </div>
    );
  }
  return (
    <div aria-hidden="true" className="pointer-events-none relative h-0">
      <div className="fixed inset-0">
        <Particles kind="neve" amount={home ? 0.3 : 0.1} />
      </div>
      <div
        className={cn(
          'absolute inset-x-0 -top-2 z-10 mx-auto aspect-[2000/236]',
          home ? 'w-full max-w-[62rem] lg:w-[50%]' : 'w-3/5 max-w-[34rem] opacity-60 lg:w-[26%]',
        )}
      >
        <img src={festao} alt="" className="absolute inset-0 size-full" />
        <Lights layers={[festaoLuz1, festaoLuz2]} />
      </div>
      {(['left-0', 'right-0 -scale-x-100'] as const).map((side) => (
        <img
          key={side}
          src={azevinho}
          alt=""
          className={cn(
            'absolute top-0 z-10 hidden lg:block',
            home ? 'w-[7%]' : 'w-[4%] opacity-70',
            side,
          )}
        />
      ))}
      {/* Na margem da esquerda, que só existe no computador. */}
      <div className="fixed bottom-0 left-0 z-10 hidden aspect-[620/860] w-[7.8%] lg:block">
        <img src={arvore} alt="" className="absolute inset-0 size-full" />
        <Lights layers={[arvoreLuz1, arvoreLuz2]} />
      </div>
    </div>
  );
}

/** O gorro no emblema. */
export function FestiveHat() {
  return useFestiveTheme() === 'natal' ? (
    <img
      src={gorro}
      alt=""
      className="pointer-events-none absolute -left-1.5 -top-2.5 w-8 max-w-none -rotate-12"
    />
  ) : null;
}

/** Papai Noel na chaminé, em cima do primeiro bloco do Início. */
export function FestiveSanta() {
  return useFestiveTheme() === 'natal' ? (
    <img
      src={noel}
      alt=""
      className="pointer-events-none absolute -bottom-8 right-[4%] w-24 lg:w-28 3xl:w-30"
    />
  ) : null;
}
