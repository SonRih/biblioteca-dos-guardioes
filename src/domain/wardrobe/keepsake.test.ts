import { describe, expect, it } from 'vitest';

import { keepsakeLines } from './keepsake';
import type { Keepsake } from './wardrobe';

const base: Keepsake = {
  on: '2026-12-25',
  games: 0,
  completed: 0,
  first: null,
  last: null,
  companion: null,
};

describe('texto do cartão', () => {
  it('biblioteca vazia ganha um convite, não um zero', () => {
    expect(keepsakeLines(base)).toEqual([
      'A sua biblioteca ainda está em branco. Toda coleção começa assim.',
      'Que 2027 traga boas histórias, e tempo para jogar todas.',
    ]);
  });

  it('fora da virada do ano, o voto não cita ano', () => {
    expect(keepsakeLines({ ...base, on: '2027-10-12' }).at(-1)).toBe(
      'Que nunca faltem boas histórias, e tempo para jogar todas.',
    );
  });

  it('um jogo só não vira plural nem comparação', () => {
    const only = { title: 'Hades', year: 2026 };
    expect(keepsakeLines({ ...base, games: 1, completed: 1, first: only, last: only })).toEqual([
      'A sua biblioteca guarda 1 jogo.',
      'Você já viu os créditos dele.',
      'Que 2027 traga boas histórias, e tempo para jogar todas.',
    ]);
  });

  it('conta o caminho inteiro e quem estava junto', () => {
    expect(
      keepsakeLines({
        ...base,
        // Aberto depois da virada: o voto é para o ano que já começou.
        on: '2027-01-03',
        games: 1240,
        completed: 46,
        first: { title: 'Alan Wake', year: 2012 },
        last: { title: 'Split Fiction', year: 2026 },
        companion: { name: 'Diego', games: 1 },
      }),
    ).toEqual([
      'A sua biblioteca guarda 1.240 jogos.',
      'Você viu os créditos de 46 deles.',
      'O zerado mais antigo é Alan Wake, de 2012. O mais recente é Split Fiction.',
      'Diego esteve do seu lado em 1 final.',
      'Que 2027 traga boas histórias, e tempo para jogar todas.',
    ]);
  });
});
