import { describe, expect, it } from 'vitest';

import { limitMessage } from './batch';

describe('pausa pelo limite de buscas (14.3C)', () => {
  it('diz quanto já foi, quando continua e que dá para sair', () => {
    expect(limitMessage('search', 312, 1474, 60)).toBe(
      '312 de 1.474 procurados · continua em 1 min · você pode sair desta tela (o que já foi ligado fica salvo)',
    );
    expect(limitMessage('accept', 10, 40, 45)).toMatch(/^10 de 40 aceitos · continua em 45 s/);
  });
});
