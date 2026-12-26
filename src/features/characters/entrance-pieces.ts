import { useEffect, useState } from 'react';

import type { FestiveSkin, Showpiece } from '../../domain/characters/catalog';
import type { ParticleName } from '../../shared/fx/particles';
import arraial from './arte/entrada-arraial.webp';
import cabra from './arte/entrada-cabra.webp';
import frevo from './arte/entrada-frevo.webp';
import lanterna from './arte/entrada-lanterna.webp';
import natal from './arte/entrada-natal.webp';
import papelao from './arte/entrada-papelao.webp';
import toca from './arte/entrada-toca.webp';
import ventos from './arte/entrada-ventos.webp';

interface EntrancePiece {
  /** A peça que cobre o personagem e se abre (`scripts/arte/entradas.py`). */
  art: string;
  /** Cores do que voa quando ela abre. */
  colors: readonly string[];
  /** Quando abre, em milissegundos. */
  opens: number;
  particles?: ParticleName;
}

/** A entrada de cada skin de festa (ADR-107). O movimento fica em `styles.css`. */
const PIECES: Record<FestiveSkin, EntrancePiece> = {
  cabra: { art: cabra, colors: ['#e0a83c', '#ffd98a', '#d8261c'], opens: 750 },
  natal: {
    art: natal,
    colors: ['#f4f7fb', '#bfe4ff', '#f0bc4e', '#d8261c'],
    opens: 850,
    particles: 'neve',
  },
  frevo: {
    art: frevo,
    colors: ['#ffcf24', '#e8283c', '#2f8fe8', '#23b05f'],
    opens: 950,
    particles: 'confete',
  },
  toca: { art: toca, colors: ['#8fd6c8', '#ff8fb4', '#ffd35a', '#fff8ea'], opens: 850 },
  arraial: { art: arraial, colors: ['#ff8a10', '#ffd23a', '#e2322a'], opens: 700 },
  ventos: {
    art: ventos,
    colors: ['#8cc152', '#3f8a4d', '#e8a23a', '#c4372c'],
    opens: 1050,
    particles: 'folha',
  },
  papelao: {
    art: papelao,
    colors: ['#ef4a3c', '#ffc02e', '#37b36a', '#2f8fe8', '#a86be0'],
    opens: 700,
    particles: 'aviao',
  },
  lanterna: {
    art: lanterna,
    colors: ['#ff9a14', '#ffd23a', '#8a4fd0'],
    opens: 1000,
    particles: 'morcego',
  },
};

export const entrancePiece = (kind: Showpiece | null): EntrancePiece | null =>
  (PIECES as Partial<Record<Showpiece, EntrancePiece>>)[kind ?? 'corsario'] ?? null;

const loaded = new Set<string>();
/** Sem a peça em um segundo, a entrada segue sem ela. */
const PATIENCE = 1000;

/** A peça já pode aparecer. Sem isto, a primeira entrada tocaria com a imagem ainda a caminho. */
export function useEntrancePiece(piece: EntrancePiece | null): boolean {
  const src = piece?.art;
  const [ready, setReady] = useState<string | null>(null);
  useEffect(() => {
    if (!src || loaded.has(src)) return undefined;
    const done = () => {
      loaded.add(src);
      setReady(src);
    };
    const image = new Image();
    image.addEventListener('load', done);
    image.src = src;
    const late = window.setTimeout(done, PATIENCE);
    return () => {
      image.removeEventListener('load', done);
      window.clearTimeout(late);
    };
  }, [src]);
  return !src || ready === src || loaded.has(src);
}
