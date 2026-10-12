import { describe, expect, it } from 'vitest';

import { daysUntil } from '../../domain/data/types';
import { fromRestoreError } from './data-adapter';

describe('fromRestoreError', () => {
  it('traduz os erros da restauração', () => {
    expect(fromRestoreError({ code: '23505', message: 'duplicate key' }).code).toBe(
      'restore_conflict',
    );
    expect(
      fromRestoreError({ code: 'P0001', message: 'prazo de 30 dias da lixeira expirou' }).code,
    ).toBe('trash_expired');
    expect(
      fromRestoreError({
        code: 'P0001',
        message: 'o item pertence a um jogo ou conclusão na lixeira; restaure-o primeiro',
      }).code,
    ).toBe('restore_parent_first');
    expect(fromRestoreError({ code: 'XX000', message: 'interno' }).code).toBe('unknown');
  });
});

describe('daysUntil', () => {
  const now = new Date('2026-10-12T12:00:00Z');

  it('conta os dias inteiros que faltam', () => {
    expect(daysUntil('2026-11-11T12:00:00Z', now)).toBe(29);
    expect(daysUntil('2026-10-13T11:00:00Z', now)).toBe(0);
    expect(daysUntil('2026-10-01T00:00:00Z', now)).toBe(0);
  });
});
