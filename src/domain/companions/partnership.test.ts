import { describe, expect, it } from 'vitest';

import { missingLabel, partnershipLevel } from './partnership';

describe('nível de parceria (doc 18 regra 35)', () => {
  it.each([
    [0, null, 'Conhecido', 1],
    [1, 'Conhecido', 'Companheiro', 2],
    [2, 'Conhecido', 'Companheiro', 1],
    [3, 'Companheiro', 'Parceiro de batalha', 5],
    [14, 'Parceiro de batalha', 'Aliado lendário', 1],
    [29, 'Aliado lendário', 'Irmão de jornada', 1],
    [30, 'Irmão de jornada', null, 0],
    [120, 'Irmão de jornada', null, 0],
  ])('%i jogos → %s (próxima: %s, faltam %i)', (games, tier, next, missing) => {
    const level = partnershipLevel(games);
    expect(level.tier?.label ?? null).toBe(tier);
    expect(level.next?.label ?? null).toBe(next);
    expect(level.missing).toBe(missing);
  });

  it('progresso entre a faixa atual e a próxima', () => {
    expect(partnershipLevel(0).progress).toBe(0);
    expect(partnershipLevel(2).progress).toBe(0.5);
    expect(partnershipLevel(30).progress).toBe(1);
  });

  it('o nível conta jogos diferentes, não conclusões: quem passa a contagem decide', () => {
    // 3 zeramentos do mesmo jogo = 1 jogo: continua Conhecido.
    expect(partnershipLevel(1).tier?.label).toBe('Conhecido');
  });

  it('frase do que falta', () => {
    expect(missingLabel(1)).toBe('falta 1 jogo zerado junto');
    expect(missingLabel(2)).toBe('faltam 2 jogos zerados juntos');
  });
});
