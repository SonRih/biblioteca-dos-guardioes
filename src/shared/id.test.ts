import { describe, expect, it } from 'vitest';

import { UUID_V7, uuidv7 } from './id';

describe('uuidv7', () => {
  it('gera versão 7 e variante RFC 9562', () => {
    for (let index = 0; index < 200; index++) {
      expect(uuidv7()).toMatch(UUID_V7);
    }
  });

  it('embute o instante em ms nos 48 bits iniciais', () => {
    const id = uuidv7(0x0192_3456_789a, new Uint8Array(10));
    expect(id.startsWith('01923456-789a-7')).toBe(true);
  });

  it('ordena por tempo entre milissegundos diferentes', () => {
    const a = uuidv7(1_000);
    const b = uuidv7(2_000);
    expect(a < b).toBe(true);
  });

  it('não repete', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => uuidv7()));
    expect(ids.size).toBe(1000);
  });
});
