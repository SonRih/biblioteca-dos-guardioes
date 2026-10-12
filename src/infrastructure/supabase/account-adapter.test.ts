import { describe, expect, it } from 'vitest';

import { toAccountFailure } from './account-adapter';

describe('toAccountFailure', () => {
  it('username já usado (unique do perfil)', () => {
    expect(
      toAccountFailure({
        code: '23505',
        message: 'duplicate key value violates unique constraint "profiles_username_key"',
      }).code,
    ).toBe('username_taken');
  });

  it('username reservado (trigger com hint)', () => {
    expect(
      toAccountFailure({ code: '23514', message: 'username reservado', hint: 'username_reserved' })
        .code,
    ).toBe('username_reserved');
  });

  it('outras violações viram entrada inválida', () => {
    expect(toAccountFailure({ code: '23514', message: 'violates check constraint' }).code).toBe(
      'invalid_input',
    );
  });

  it('erros do Storage', () => {
    expect(toAccountFailure({ statusCode: '413', message: 'Payload too large' }).code).toBe(
      'file_too_large',
    );
    expect(toAccountFailure({ statusCode: '415', message: 'invalid mime type' }).code).toBe(
      'file_type',
    );
  });

  it('rede e desconhecido', () => {
    expect(toAccountFailure(new TypeError('Failed to fetch')).code).toBe('network');
    expect(toAccountFailure({ code: 'XX000', message: 'interno' }).code).toBe('unknown');
  });
});
